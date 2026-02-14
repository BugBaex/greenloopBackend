require("dotenv").config();
const mongoose = require("mongoose");
const Product = require("../models/product");

const sampleProducts = [
  {
    sku: "fa-cement-001",
    name: "Fly Ash Cement Grade",
    brand: "ThermalPower Co.",
    category: "minerals",
    materialType: "Mineral",
    sourceIndustry: "Power Generation",
    currentApplications: ["Cement Production", "Concrete Manufacturing"],
    image: "https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=500",
    description: "High-quality fly ash from coal power plants, suitable for cement and concrete applications. Reduces carbon footprint and improves concrete strength.",
    quantityAvailable: 5000,
    unit: "ton",
    minOrderQuantity: 10,
    price: 50,
    purityPercentage: 85,
    moistureContent: 0.5,
    hazardClass: "Non-Hazardous",
    location: "Chennai, Tamil Nadu",
    isActive: true,
    isFeatured: true,
    ratingScore: 4.5,
  },
  {
    sku: "ss-aggregate-002",
    name: "Steel Slag Aggregate",
    brand: "MetalWorks Ltd.",
    category: "metals",
    materialType: "Ferrous",
    sourceIndustry: "Steel Manufacturing",
    currentApplications: ["Road Construction", "Railway Ballast", "Foundation Fill"],
    image: "https://images.unsplash.com/photo-1565008576549-57569a49371d?w=500",
    description: "Crushed steel slag from integrated steel plants. Excellent for road base, railway ballast, and general construction aggregate.",
    quantityAvailable: 8000,
    unit: "ton",
    minOrderQuantity: 20,
    price: 35,
    hazardClass: "Non-Hazardous",
    location: "Coimbatore, Tamil Nadu",
    isActive: true,
    isFeatured: true,
    ratingScore: 4.7,
  },
  {
    sku: "tw-bundle-003",
    name: "Textile Waste Cotton Mix",
    brand: "FabricRecycle India",
    category: "polymers",
    materialType: "Organic",
    sourceIndustry: "Textile Manufacturing",
    currentApplications: ["Recycled Fabric", "Insulation Material", "Paper Manufacturing"],
    image: "https://images.unsplash.com/photo-1617122365485-64ea3c4f3b1d?w=500",
    description: "Mixed textile cutting waste from garment factories. 70% cotton, 30% polyester blend. Clean and sorted for recycling.",
    quantityAvailable: 2000,
    unit: "kg",
    minOrderQuantity: 100,
    price: 15,
    moistureContent: 5,
    hazardClass: "Non-Hazardous",
    location: "Tirupur, Tamil Nadu",
    isActive: true,
    isFeatured: true,
    ratingScore: 4.3,
  },
  {
    sku: "rs-husk-004",
    name: "Rice Husk Biomass",
    brand: "AgroWaste Solutions",
    category: "organic",
    materialType: "Organic",
    sourceIndustry: "Agriculture",
    currentApplications: ["Biofuel", "Animal Bedding", "Soil Amendment"],
    image: "https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?w=500",
    description: "Clean rice husk from paddy processing mills. High calorific value, suitable for biomass power generation and multiple industrial applications.",
    quantityAvailable: 10000,
    unit: "ton",
    minOrderQuantity: 5,
    price: 8,
    moistureContent: 10,
    calorificValue: 3500,
    hazardClass: "Non-Hazardous",
    location: "Thanjavur, Tamil Nadu",
    isActive: true,
    isFeatured: false,
    ratingScore: 4.6,
  },
  {
    sku: "gp-gypsum-005",
    name: "Phosphogypsum Industrial Grade",
    brand: "ChemFertilizers Inc.",
    category: "minerals",
    materialType: "Mineral",
    sourceIndustry: "Fertilizer Production",
    currentApplications: ["Cement Retardant", "Soil Conditioner", "Wallboard Production"],
    image: "https://images.unsplash.com/photo-1572635148818-ef6fd45eb394?w=500",
    description: "Phosphogypsum by-product from phosphoric acid production. Suitable for construction and agricultural applications.",
    quantityAvailable: 3000,
    unit: "ton",
    minOrderQuantity: 15,
    price: 25,
    purityPercentage: 92,
    moistureContent: 20,
    hazardClass: "Regulated",
    handlingInstructions: "Store in covered area, avoid direct contact with water",
    location: "Visakhapatnam, Andhra Pradesh",
    isActive: true,
    isFeatured: false,
    ratingScore: 4.1,
  },
  {
    sku: "cp-chips-006",
    name: "Copper Wire Chips",
    brand: "E-WasteRecovery",
    category: "metals",
    materialType: "Non-Ferrous",
    sourceIndustry: "Electronics Recycling",
    currentApplications: ["Copper Recovery", "Alloy Production"],
    image: "https://images.unsplash.com/photo-1618004652321-13a63e576b80?w=500",
    description: "Clean copper wire chips from cable recycling. 95%+ copper content, minimal contamination.",
    quantityAvailable: 500,
    unit: "kg",
    minOrderQuantity: 50,
    price: 450,
    purityPercentage: 96,
    hazardClass: "Non-Hazardous",
    location: "Bangalore, Karnataka",
    isActive: true,
    isFeatured: true,
    ratingScore: 4.8,
  },
  {
    sku: "ps-pellets-007",
    name: "Plastic Scrap HDPE Pellets",
    brand: "PolyRecycle Co.",
    category: "polymers",
    materialType: "Polymer",
    sourceIndustry: "Plastic Manufacturing",
    currentApplications: ["Injection Molding", "Pipe Manufacturing", "Packaging"],
    image: "https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?w=500",
    description: "Recycled HDPE pellets from post-industrial waste. Clean, sorted by color, ready for reprocessing.",
    quantityAvailable: 1500,
    unit: "kg",
    minOrderQuantity: 100,
    price: 55,
    purityPercentage: 98,
    moistureContent: 0.2,
    hazardClass: "Non-Hazardous",
    location: "Mumbai, Maharashtra",
    isActive: true,
    isFeatured: false,
    ratingScore: 4.4,
  },
  {
    sku: "ba-ash-008",
    name: "Bottom Ash Construction Grade",
    brand: "ThermalPower Co.",
    category: "minerals",
    materialType: "Mineral",
    sourceIndustry: "Power Generation",
    currentApplications: ["Road Embankment", "Brick Manufacturing", "Landfill Cover"],
    image: "https://images.unsplash.com/photo-1589939705384-5185137a7f0f?w=500",
    description: "Bottom ash collected from coal power plants. Coarser than fly ash, ideal for construction and landfill applications.",
    quantityAvailable: 6000,
    unit: "ton",
    minOrderQuantity: 25,
    price: 30,
    moistureContent: 8,
    hazardClass: "Non-Hazardous",
    location: "Neyveli, Tamil Nadu",
    isActive: true,
    isFeatured: false,
    ratingScore: 4.2,
  },
];

async function seedProducts() {
  try {
    if (!process.env.MONGO_URI) {
      console.error("MONGO_URI not set in environment");
      process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("[seedProducts] Connected to MongoDB");

    // Clear existing products (optional - comment out to keep existing)
    const existingCount = await Product.countDocuments();
    console.log(`Found ${existingCount} existing products`);

    if (existingCount === 0) {
      console.log("No existing products, adding sample products...");
      
      for (const productData of sampleProducts) {
        try {
          const product = await Product.create(productData);
          console.log(`✓ Created: ${product.name} (${product.sku})`);
        } catch (err) {
          console.error(`✗ Failed to create ${productData.name}:`, err.message);
        }
      }

      const finalCount = await Product.countDocuments();
      console.log(`\n✓ Seed complete! Total products: ${finalCount}`);
    } else {
      console.log("Products already exist in database. Skipping seed.");
      console.log("To re-seed, delete existing products first.");
    }

    await mongoose.connection.close();
    console.log("[seedProducts] Connection closed");
    process.exit(0);
  } catch (err) {
    console.error("[seedProducts] Error:", err.message);
    process.exit(1);
  }
}

seedProducts();
