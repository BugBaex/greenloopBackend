const express = require("express");
const router = express.Router();
const {
  createProduct,
  getProducts,
  getFilterOptions,
  getProduct,
  updateReview,
  getFeaturedProducts,
  updateProduct,
  deleteProduct,
} = require("../controllers/product");
const { verifyToken, adminOnly } = require("../middleware/auth");
router.route("/featured").get(getFeaturedProducts);
router.route("/create").post(adminOnly, createProduct);
router.route("/update/:slug").put(adminOnly, updateProduct);
router.route("/delete/:id").delete(adminOnly, deleteProduct);
router.route("/filter").get(getProducts);
router.route("/filterOptions").get(getFilterOptions);
router.route("/options").get(getFilterOptions);
router.route("/review").put(verifyToken, updateReview);
router.route("/:slug").get(getProduct);

module.exports = router;
