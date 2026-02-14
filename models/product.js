const mongoose = require("mongoose");

// NOTE: Schema transitioned from shoe e-commerce to industrial by-product marketplace (GreenLoop)
const productSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: [true, "Please provide a sku"],
      trim: true,
      lowercase: true,
      index: true,
      unique: true,
    },
    name: {
      type: String,
      required: [true, "Please provide a name"],
      trim: true,
    },
    slug: {
      type: String,
      trim: true,
      unique: true,
      index: true,
    },
    // Legacy 'brand' now maps to 'supplierName' conceptually
    brand: {
      type: String,
      trim: true,
    },
    supplierName: { type: String, trim: true },
    category: {
      type: String,
      lowercase: true,
      trim: true,
      required: [true, "Please provide a category"], // e.g., metals, minerals, polymers
      index: true,
    },
    materialType: {
      type: String, // e.g., Ferrous, Non-Ferrous, Organic, Mineral, Polymer
      trim: true,
    },
    sourceIndustry: { type: String, trim: true }, // e.g., Steel Plant, Power Generation
    currentApplications: [{ type: String, trim: true }],
    image: {
      type: String,
      trim: true,
      required: [true, "Please provide an image"],
    },
    description: {
      type: String,
      trim: true,
      required: [true, "Please provide a description"],
    },
    // Replacing sizeQuantity with a single inventory quantity & unit
    quantityAvailable: { type: Number, min: 0, default: 0 },
    unit: {
      type: String,
      enum: ["kg", "ton", "m3", "liters", "barrels", "pieces"],
      default: "kg",
    },
    minOrderQuantity: { type: Number, min: 0, default: 0 },
    price: {
      type: Number,
      required: [true, "Please provide a price"], // price per unit
    },
    purityPercentage: { type: Number, min: 0, max: 100 },
    moistureContent: { type: Number, min: 0, max: 100 },
    calorificValue: { type: Number }, // for biomass residues (kcal/kg)
    hazardClass: {
      type: String,
      enum: ["Non-Hazardous", "Regulated", "Hazardous"],
      default: "Non-Hazardous",
    },
    handlingInstructions: { type: String, trim: true },
    location: { type: String, trim: true }, // could be extended to geo coords
    // Legacy fields maintained for backward compatibility (deprecated)
    color: { type: String, trim: true },
    material: { type: String, trim: true },
    sizeQuantity: [
      {
        size: { type: Number },
        quantity: { type: Number },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    ratings: [
      {
        name: {
          type: String,
          default: "Anonymous",
        },
        rating: {
          type: Number,
        },
        review: {
          type: String,
          trim: true,
        },
        date: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    ratingScore: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Utility to slugify a string (basic, dependency-free)
function slugify(str) {
  return str
    .toString()
    .trim()
    .toLowerCase()
    .replace(/['"`]/g, "") // remove quotes
    .replace(/[^a-z0-9]+/g, "-") // non alphanumeric -> dash
    .replace(/^-+|-+$/g, "") // trim dashes
    .replace(/--+/g, "-"); // collapse repeats
}

// Pre-save hook to auto-generate unique slug based on name if missing or name changed
productSchema.pre("save", async function (next) {
  if (!this.isModified("name") && this.slug) return next();
  if (!this.name) return next();
  const base = slugify(this.name);
  let candidate = base;
  let counter = 1;
  while (
    await this.constructor.findOne({
      slug: candidate,
      _id: { $ne: this._id },
    })
  ) {
    candidate = `${base}-${counter++}`;
  }
  this.slug = candidate;
  next();
});

module.exports = mongoose.model("Product", productSchema);
