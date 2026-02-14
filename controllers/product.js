require("dotenv").config();
const product = require("../models/product");
const asyncErrorHandler = require("../middleware/asyncErrorHandler");
const errorHandler = require("../utils/errorHandler");
const order = require("../models/order");
const user = require("../models/user");
const category = require("../models/category");

const getAllProducts = asyncErrorHandler(async (req, res, next) => {
  const products = await product.find({});
  res.status(200).json({
    success: true,
    products,
  });
});

const getProducts = asyncErrorHandler(async (req, res, next) => {
  const page = parseInt(req.query.page) - 1 || 0;
  const limit = parseInt(req.query.limit) || 12;
  const search = req.query.search || "";
  const sortParam = req.query.sortBy?.value || req.query.sortBy || "createdAt_asc";
  const priceRange = req.query.price || { minPrice: 0, maxPrice: Infinity };
  const categoryOpt = req.query.category;

  const minPrice = parseInt(priceRange.minPrice) || 0;
  const maxPrice = priceRange.maxPrice === Infinity || priceRange.maxPrice === "Infinity" 
    ? Number.MAX_SAFE_INTEGER 
    : parseInt(priceRange.maxPrice) || Number.MAX_SAFE_INTEGER;

  const query = {
    name: { $regex: search, $options: "i" },
    price: {
      $gte: minPrice,
      $lte: maxPrice,
    },
    isActive: true,
  };

  if (categoryOpt && categoryOpt.trim() !== "") {
    // Handle multiple categories separated by comma
    const categories = categoryOpt.split(",").map(c => c.trim()).filter(c => c);
    if (categories.length > 0) {
      // Match products that contain any of the selected categories
      query.category = { $regex: categories.join("|"), $options: "i" };
    }
  }

  let sortField = "createdAt";
  let sortOrder = 1;

  if (sortParam) {
    const [field, order] = sortParam.split("_");
    if (field) {
      sortField = field;
    }
    if (order && order.toLowerCase() === "desc") {
      sortOrder = -1;
    }
  }

  const products = await product
    .find(query)
    .sort({ [sortField]: sortOrder })
    .skip(page * limit)
    .limit(limit);

  const categoryOption = await category.find({}).select("name");
  const categoryOptions = categoryOption.map((category) => category.name);
  const total = await product.countDocuments(query);

  res.status(200).json({
    success: true,
    count: total,
    products,
    categoryOptions,
  });
});

const getProduct = asyncErrorHandler(async (req, res, next) => {
  const { slug } = req.params;

  const productExists = await product.findOne({ slug, isActive: true });
  if (!productExists) {
    return next(new errorHandler("No such product exist", 404));
  }

  return res.status(200).json({
    success: true,
    data: productExists,
  });
});

const createProduct = asyncErrorHandler(async (req, res, next) => {
  let {
    sku,
    name,
    image,
    desc,
    price,
    category,
    featured,
    // New fields
    materialType,
    sourceIndustry,
    currentApplications,
    quantityAvailable,
    unit,
    minOrderQuantity,
    purityPercentage,
    moistureContent,
    calorificValue,
    hazardClass,
    handlingInstructions,
    location,
    supplierName,
    // legacy optional
    brand,
  } = req.body;

  if (!name || !image || !desc || !price || !category) {
    return next(new errorHandler("Required fields missing", 400));
  }

  // Auto-generate SKU if not supplied (mat-<base36timestamp>-<rand>)
  if (!sku) {
    let generated;
    let exists = true;
    while (exists) {
      generated = `mat-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      // ensure uniqueness
      // eslint-disable-next-line no-await-in-loop
      const found = await product.findOne({ sku: generated });
      if (!found) exists = false;
    }
    sku = generated;
  }

  const productExists = await product.findOne({ sku });
  if (productExists) {
    return next(new errorHandler("Product already exists", 400));
  }

  await product.create({
    sku,
    name,
    brand, // legacy
    supplierName: supplierName || brand,
    image,
    description: desc,
    price,
    category,
    isFeatured: featured,
    materialType,
    sourceIndustry,
    currentApplications,
    quantityAvailable: quantityAvailable ?? 0,
    unit,
    minOrderQuantity: minOrderQuantity ?? 0,
    purityPercentage,
    moistureContent,
    calorificValue,
    hazardClass,
    handlingInstructions,
    location,
  });

  if (brand) {
    const productBrand = await brands.findOne({ name: brand });
    if (productBrand) {
      productBrand.totalProducts += 1;
      productBrand.activeProducts += 1;
      await productBrand.save();
    }
  }

  res.status(201).json({
    success: true,
    message: "Product created successfully",
  });
});

const updateProduct = asyncErrorHandler(async (req, res, next) => {
  const { slug } = req.params;
  let {
    sku,
    name,
    image,
    desc,
    price,
    category,
    featured,
    materialType,
    sourceIndustry,
    currentApplications,
    quantityAvailable,
    unit,
    minOrderQuantity,
    purityPercentage,
    moistureContent,
    calorificValue,
    hazardClass,
    handlingInstructions,
    location,
    supplierName,
    brand, // legacy optional
  } = req.body;

  if (!name || !image || !desc || !price || !category) {
    return next(new errorHandler("Required fields missing", 400));
  }

  const productExists = await product.findOne({ slug });
  if (!productExists) {
    return next(new errorHandler("Product does not exist", 404));
  }

  if (sku) productExists.sku = sku; // keep old if not provided
  productExists.name = name;
  productExists.brand = brand;
  productExists.supplierName = supplierName || brand;
  productExists.image = image;
  productExists.description = desc;
  productExists.price = price;
  productExists.category = category;
  productExists.isFeatured = featured;
  productExists.materialType = materialType;
  productExists.sourceIndustry = sourceIndustry;
  productExists.currentApplications = currentApplications;
  productExists.quantityAvailable = quantityAvailable;
  productExists.unit = unit;
  productExists.minOrderQuantity = minOrderQuantity;
  productExists.purityPercentage = purityPercentage;
  productExists.moistureContent = moistureContent;
  productExists.calorificValue = calorificValue;
  productExists.hazardClass = hazardClass;
  productExists.handlingInstructions = handlingInstructions;
  productExists.location = location;

  await productExists.save();

  res.status(200).json({
    success: true,
    message: "Product updated successfully",
  });
});

// Soft delete not required now; performing hard delete. Could be changed to soft later.
const deleteProduct = asyncErrorHandler(async (req, res, next) => {
  const { id } = req.params;
  const prod = await product.findById(id);
  if (!prod) return next(new errorHandler("Product not found", 404));
  await product.deleteOne({ _id: id });
  return res.status(200).json({ success: true, message: "Product deleted" });
});

const getFilterOptions = asyncErrorHandler(async (req, res, next) => {
  const categories = await category.find({}).select("name");
  const categoryOptions = categories.map(cat => cat.name);

  res.status(200).json({
    success: true,
    categoryOptions,
  });
});

const updateReview = asyncErrorHandler(async (req, res, next) => {
  console.log("called");
  const id = req.tokenId;
  const { rating, review, productId, orderId } = req.body;
  const userObj = await user.findById(id).select("name");
  if (!userObj) {
    return next(new errorHandler("Invalid Token", 401));
  }
  const productObj = await product.findById(productId);
  if (!productObj) {
    return next(new errorHandler("Invalid Product id", 404));
  }
  productObj.ratings.push({ rating, review, name: userObj.name });
  productObj.ratingScore += rating;
  await productObj.save();

  const orderObj = await order.findById(orderId);
  orderObj.products = orderObj.products.map((item) => {
    if (String(item.productId) === String(productId)) {
      item.isReviewed = true;
    }
    return item;
  });
  await orderObj.save();
  return res.status(200).json({
    success: true,
    message: "Review added successfully",
  });
});

const getFeaturedProducts = asyncErrorHandler(async (req, res, next) => {
  const featured = await product
    .find({ isActive: true, isFeatured: true })
    .limit(8);
  const trending = await product
    .find({ isActive: true })
    .sort({ price: 1 })
    .limit(4);
  res.status(200).json({
    success: true,
    featured,
    trending,
  });
});
module.exports = {
  createProduct,
  getProducts,
  getProduct,
  getFilterOptions,
  updateReview,
  getFeaturedProducts,
  updateProduct,
  deleteProduct,
};
