const user = require("../models/user");
const asyncErrorHandler = require("../middleware/asyncErrorHandler");
const errorHandler = require("../utils/errorHandler");
const Product = require("../models/product");

const getCart = asyncErrorHandler(async (req, res, next) => {
  const userObj = await user.findById(req.tokenId).populate({
    path: "cart.items.productId",
    select: "name price brand image slug",
  });
  if (!userObj) {
    return next(new errorHandler("Invalid Token", 401));
  }
  // Recompute total to correct any historical drift
  const recomputed = userObj.cart.items.reduce((sum, item) => {
    if (item.productId && typeof item.productId.price === "number") {
      return sum + item.productId.price * item.qty;
    }
    return sum;
  }, 0);
  if (recomputed !== userObj.cart.totalPrice) {
    userObj.cart.totalPrice = recomputed;
    await userObj.save();
  }
  return res.status(200).json(userObj.cart);
});

const addToCart = asyncErrorHandler(async (req, res, next) => {
  const id = req.tokenId;
  const { productId, qty } = req.body;
  const userObj = await user.findById(id);

  if (!userObj) {
    return next(new errorHandler("Invalid Token", 401));
  }

  const productObj = await Product.findById(productId).select(
    "price quantityAvailable"
  );
  if (!productObj) {
    return next(new errorHandler("Invalid Product id", 404));
  }

  const existingItem = userObj.cart.items.find(
    (item) => String(item.productId) === String(productId)
  );
  if (existingItem) {
    existingItem.qty += qty;
  } else {
  userObj.cart.items.push({ productId, qty });
  }
  // Recompute instead of incremental to avoid drift
  const recomputed = await Promise.all(
    userObj.cart.items.map(async (i) => {
      const p = await Product.findById(i.productId).select("price");
      return p ? p.price * i.qty : 0;
    })
  ).then((vals) => vals.reduce((a, b) => a + b, 0));
  userObj.cart.totalPrice = recomputed;
  await userObj.save();

  return res
    .status(200)
    .json({ message: "Product added to cart successfully" });
});

const deleteCart = asyncErrorHandler(async (req, res, next) => {
  const id = req.tokenId;
  const _id = req.params.id;
  const userObj = await user.findById(id).populate({
    path: "cart.items.productId",
    select: "name price brand image slug",
  });

  if (!userObj) {
    return next(new errorHandler("Invalid Token", 401));
  }

  const itemToRemove = userObj.cart.items.find(
    (item) => String(item._id) === String(_id)
  );

  if (!itemToRemove) {
    return next(new errorHandler("Item not found in cart", 404));
  }

  userObj.cart.items = userObj.cart.items.filter(
    (item) => String(item._id) !== String(_id)
  );
  // Recompute total
  userObj.cart.totalPrice = userObj.cart.items.reduce((sum, item) => {
    if (item.productId && typeof item.productId.price === "number") {
      return sum + item.productId.price * item.qty;
    }
    return sum;
  }, 0);
  await userObj.save();
  return res.status(200).json({
    success: true,
    message: "Product removed from cart successfully",
    cart: userObj.cart,
  });
});

const updateCart = asyncErrorHandler(async (req, res, next) => {
  const { cartId } = req.params;
  const { qty } = req.body;
  const id = req.tokenId;
  const userObj = await user.findById(id).populate({
    path: "cart.items.productId",
    select: "name price brand image slug",
  });

  if (!userObj) {
    return next(new errorHandler("Invalid Token", 401));
  }

  const itemToUpdate = userObj.cart.items.id(cartId);
  if (!itemToUpdate) {
    return next(new errorHandler("Item not found in cart", 404));
  }
  if (itemToUpdate.qty === qty) {
    return res.status(200).json({ message: "Cart updated successfully" });
  }
  const productPrice = await Product.findById(itemToUpdate.productId).select(
    "price"
  );
  if (!productPrice) {
    return next(new errorHandler("Invalid Product id", 404));
  }

  if (qty <= 0) {
    userObj.cart.items = userObj.cart.items.filter(
      (item) => String(item._id) !== String(cartId)
    );
  } else {
    itemToUpdate.qty = qty;
  }
  // Recompute
  userObj.cart.totalPrice = await userObj.cart.items.reduce(async (ps, item) => {
    const sum = await ps;
    const p = await Product.findById(item.productId).select("price");
    return sum + (p ? p.price * item.qty : 0);
  }, Promise.resolve(0));
  await userObj.save();

  return res.status(200).json({
    message: "Product added to cart successfully",
    cart: userObj.cart,
  });
});

module.exports = { addToCart, getCart, deleteCart, updateCart };
