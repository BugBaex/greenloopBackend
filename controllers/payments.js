require("dotenv").config();
const asyncErrorHandler = require("../middleware/asyncErrorHandler");
const Stripe = require("stripe");
const order = require("../models/order");
const user = require("../models/user");
const product = require("../models/product");

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

const checkout = asyncErrorHandler(async (req, res) => {
  const id = req.tokenId;
  const email = req.tokenEmail;
  const { coupon } = req.body || {};

  const cartObj = await user
    .findById(id)
    .populate({
      path: "cart.items.productId",
      select: "name price image supplierName",
    })
    .select("cart name");

  if (!cartObj || !cartObj.cart || cartObj.cart.items.length === 0) {
    return res.status(400).json({ success: false, message: "Cart is empty" });
  }

  // Build cart snapshot with inventory validation
  const formattedCart = [];
  for (const item of cartObj.cart.items) {
    if (!item.productId) continue;
    formattedCart.push({
      productId: item.productId._id,
      name: item.productId.name,
      image: item.productId.image,
      qty: item.qty,
      price: item.productId.price,
    });
  }
  if (formattedCart.length === 0) {
    return res.status(400).json({ success: false, message: "Cart is empty" });
  }
  // Validate stock (quantityAvailable) before creating Stripe session
  const productDocs = await product.find({
    _id: { $in: formattedCart.map((c) => c.productId) },
  }).select("_id quantityAvailable isActive");
  const stockErrors = [];
  const stockMap = new Map(productDocs.map((p) => [p._id.toString(), p]));
  formattedCart.forEach((c) => {
    const doc = stockMap.get(c.productId.toString());
    if (!doc || !doc.isActive) {
      stockErrors.push(`${c.name} is inactive/unavailable`);
    } else if (typeof doc.quantityAvailable === "number" && c.qty > doc.quantityAvailable) {
      stockErrors.push(`${c.name} only has ${doc.quantityAvailable} left`);
    }
  });
  if (stockErrors.length) {
    return res.status(409).json({ success: false, message: stockErrors.join("; ") });
  }
  let customer;

  const existingCustomer = await stripe.customers.list({ email: email });
  if (existingCustomer.data.length > 0) {
    customer = existingCustomer.data[0];
  } else {
    customer = await stripe.customers.create({
      name: cartObj.name,
      email: email,
      metadata: { userId: id },
    });
  }

  const line_items = formattedCart.map((item) => ({
    price_data: {
      currency: "inr",
      product_data: {
        name: item.name,
        images: [item.image],
        metadata: {
          productId: item.productId.toString(),
        },
      },
      unit_amount: item.price * 100,
    },
    quantity: item.qty,
  }));

  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const sessionParams = {
    line_items,
    phone_number_collection: { enabled: true },
    billing_address_collection: "required",
    shipping_address_collection: {},
    shipping_options: [
      {
        shipping_rate_data: {
          type: "fixed_amount",
          fixed_amount: { amount: 0, currency: "inr" },
          display_name: "Free shipping",
          delivery_estimate: {
            minimum: { unit: "business_day", value: 5 },
            maximum: { unit: "business_day", value: 7 },
          },
        },
      },
    ],
    mode: "payment",
    metadata: {
      cart: JSON.stringify(
        formattedCart.map((item) => ({
          productId: item.productId,
          qty: item.qty,
          price: item.price, // snapshot price
        }))
      ),
    },
    customer: customer.id,
    success_url: `${clientUrl}/checkout-success`,
    cancel_url: `${clientUrl}/cart`,
  };
  // only add discount if coupon is a non-empty trimmed string
  if (typeof coupon === "string" && coupon.trim() !== "") {
    sessionParams.discounts = [{ coupon: coupon.trim() }];
  }
  try {
    const session = await stripe.checkout.sessions.create(sessionParams);
    return res.json({ url: session.url });
  } catch (e) {
    console.error("Stripe session creation failed", e);
    return res.status(500).json({
      success: false,
      message: e?.raw?.message || e.message || "Unable to create checkout session",
    });
  }
});

const createOrder = async (customer, data) => {
  try {
    if (!data.metadata || !data.metadata.cart) {
      console.log("No cart metadata present on session");
      return;
    }
    const productsMeta = JSON.parse(data.metadata.cart);
    const products = productsMeta.map((p) => ({
      productId: p.productId,
      quantity: p.qty ?? p.quantity ?? 1,
      price: p.price, // snapshot price per unit
    }));

    await order.create({
      userId: customer.metadata.userId,
      paymentIntentId: data.payment_intent,
      products: products.map((p) => ({
        productId: p.productId,
        quantity: p.quantity,
        priceSnapshot: p.price,
      })),
      subtotal: data.amount_subtotal / 100,
      total: data.amount_total / 100,
      shipping: data.customer_details,
      payment_status: data.payment_status,
    });

    const userObj = await user.findById(customer.metadata.userId);
    userObj.cart.items = [];
    userObj.cart.totalPrice = 0;
    await userObj.save();

    // Stock deduction for new schema: decrease quantityAvailable if present
    for (const item of products) {
      try {
        const productObj = await product.findById(item.productId);
        if (productObj && typeof productObj.quantityAvailable === "number") {
          productObj.quantityAvailable = Math.max(
            0,
            (productObj.quantityAvailable || 0) - (item.quantity || 0)
          );
          await productObj.save();
        }
      } catch (e) {
        console.log("Stock deduction error", e.message);
      }
    }
    console.log("Order created successfully");
  } catch (err) {
    console.log(err);
  }
};

const webhook = asyncErrorHandler((request, response) => {
  let data;
  let eventType;
  let endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (endpointSecret) {
    // Retrieve the event by verifying the signature using the raw body and secret.
    let event;
    const sig = request.headers["stripe-signature"];
    try {
      event = stripe.webhooks.constructEvent(request.body, sig, endpointSecret);
    } catch (err) {
      console.log(`⚠️  Webhook signature verification failed.`, err);
      return response.sendStatus(400);
    }
    data = event.data.object;
    eventType = event.type;
  } else {
    // Webhook signing is recommended, but if the secret is not configured in `config.js`,
    // retrieve the event data directly from the request body.
    data = request.body.data.object;
    eventType = request.body.type;
  }
  switch (eventType) {
    case "checkout.session.completed":
      stripe.customers
        .retrieve(data.customer)
        .then(async (customer) => {
          createOrder(customer, data);
        })
        .catch((error) => {
          console.log("Error: ", error);
        });
      break;
    default:
      // console.log(`Unhandled event type ${eventType}`);
      break;
  }
  response.status(200).send();
});
module.exports = { checkout, webhook };
