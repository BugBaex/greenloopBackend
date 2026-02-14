const user = require("../models/user");
const asyncErrorHandler = require("../middleware/asyncErrorHandler");
const errorHandler = require("../utils/errorHandler");
const order = require("../models/order");
const product = require("../models/product");
const Stripe = require("stripe");
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

const getAllUsers = asyncErrorHandler(async (req, res) => {
  const users = await user
    .find({ role: "user" })
    .select("name email createdAt");
  const maxIndex = Math.max(users.length, 100);
  const usersWithFormattedDate = users.map((user) => ({
    ...user._doc,
    createdAt: new Date(user.createdAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
    index: `#${(users.indexOf(user) + 1)
      .toString()
      .padStart(maxIndex.toString().length, "0")}`,
  }));
  res.status(200).json({
    success: true,
    users: usersWithFormattedDate,
  });
});

const getAllOrders = asyncErrorHandler(async (req, res) => {
  console.log("orders");
  const { page, limit } = req.query;
  const orders = await order
    .find()
    .populate({
      path: "userId",
      select: "name",
    })
    .populate({
      path: "products.productId",
      select: "name price image slug category unit",
    })
    .select("user products createdAt delivery_status total paymentIntentId")
    .sort("-createdAt")
    .skip((page - 1) * limit)
    .limit(limit);

  const count = await order.countDocuments();
  const ordersWithFormattedDate = orders.map((order) => ({
    _id: order._id,
    user: order.userId.name,
    products: order.products.map((product) => ({
      _id: product._id,
      name: product.productId.name,
      desc: `${product.quantity} ${product.productId.unit || "unit"}`,
      image: product.productId.image,
      slug: product.productId.slug,
    })),
    total: order.total,
    delivered: order.delivery_status,
    paymentId: order.paymentIntentId,
    createdAt: new Date(order.createdAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  }));
  res.status(200).json({
    success: true,
    orders: ordersWithFormattedDate,
    count,
  });
});

const updateOrderStatus = asyncErrorHandler(async (req, res, next) => {
  const { id, status, paymentId } = req.body;
  
  if (!id || !status) {
    return next(new errorHandler("Order ID and status are required", 400));
  }
  
  const orderToUpdate = await order.findById(id);
  if (!orderToUpdate) {
    return next(new errorHandler("Order not found", 404));
  }
  
  await order.findByIdAndUpdate(id, { delivery_status: status });
  
  if (status === "Cancelled" && paymentId) {
    try {
      await stripe.refunds.create({ payment_intent: paymentId });
    } catch (stripeError) {
      console.error("Stripe refund error:", stripeError.message);
      // Continue even if refund fails - order status is still updated
    }
  }

  res.status(200).json({
    success: true,
    message: "Order status updated successfully.",
  });
});

const getAllProducts = asyncErrorHandler(async (req, res) => {
  const { page = 1, limit = 10, searchTerm = "" } = req.query;
  const products = await product
    .find({ name: { $regex: searchTerm, $options: "i" } })
    .skip((page - 1) * limit)
    .limit(Number(limit))
    .sort("name");

  const count = await product.countDocuments({
    name: { $regex: searchTerm, $options: "i" },
  });

  const formattedList = products.map((p) => ({
    _id: p._id,
    image: p.image,
    name: p.name,
    desc: p.materialType || p.category || "",
    quantityAvailable: p.quantityAvailable || 0,
    unit: p.unit || "kg",
    category: p.category,
    status: p.isActive ? "Active" : "Inactive",
    price: p.price,
    slug: p.slug,
  }));
  res.status(200).json({ success: true, count, products: formattedList });
});

const productStatus = asyncErrorHandler(async (req, res) => {
  const currentProduct = await product.findById(req.params.id);
  if (!currentProduct) {
    return res.status(404).json({ success: false, message: "Product not found" });
  }
  currentProduct.isActive = !currentProduct.isActive;
  await currentProduct.save();
  res.status(200).json({
    success: true,
    message: `Product marked as ${currentProduct.isActive ? "Active" : "Inactive"}.`,
  });
});

const getAdminDetails = asyncErrorHandler(async (req, res) => {
  const label1 = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const data1 = [];
  const label2 = ["Pending", "Delivered", "Cancelled"];
  const data2 = [];
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const firstDayOfNextMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    1
  );
  const ordersData = await order.aggregate([
    {
      $match: {
        createdAt: { $gte: new Date(new Date().getFullYear(), 0, 1) },
      },
    },
    {
      $group: {
        _id: { $month: "$createdAt" },
        totalSales: { $sum: "$total" },
        count: { $sum: 1 },
      },
    },
    {
      $sort: { _id: 1 },
    },
  ]);

  Array.from({ length: 12 }, (_, i) => {
    const monthData = ordersData.find((data) => data._id === i + 1);
    if (monthData) {
      data1.push(Number(monthData.totalSales).toFixed(2));
    } else {
      data1.push(0);
    }
  });

  const orderUpdate = await order.aggregate([
    {
      $match: {
        createdAt: {
          $gt: firstDayOfMonth,
          $lte: firstDayOfNextMonth,
        },
      },
    },
    {
      $group: {
        _id: "$delivery_status",
        count: { $sum: 1 },
      },
    },
  ]);

  label2.forEach((status) => {
    const matchingOrderUpdate = orderUpdate.find(
      (data) => data._id.toLowerCase() === status.toLowerCase()
    );

    if (matchingOrderUpdate) {
      data2.push(matchingOrderUpdate.count);
    } else {
      data2.push(0);
    }
  });
  const totalUsers = await user.countDocuments({ role: "user" });
  const totalOrders = await order.countDocuments();
  const totalProducts = await product.countDocuments();
  const totalSales = await order.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: "$total" },
      },
    },
  ]);
  res.status(200).json({
    success: true,
    bar1: { labels: label1, data: data1 },
    bar2: { labels: label2, data: data2 },
    totalUsers,
    totalOrders,
    totalProducts,
    totalSales: totalSales.length > 0 ? totalSales[0].total.toFixed(2) : "0.00",
  });
});
module.exports = {
  getAllUsers,
  getAllOrders,
  updateOrderStatus,
  getAllProducts,
  productStatus,
  getAdminDetails,
};
