require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/user");

async function createAdminUser() {
  try {
    if (!process.env.MONGO_URI) {
      console.error("MONGO_URI not set in environment");
      process.exit(1);
    }
    await mongoose.connect(process.env.MONGO_URI);
    console.log("[createAdmin] Connected to MongoDB");

    const email = process.argv[2] || "admin@gmail.com";
    const password = process.argv[3] || "password"; // Will be hashed in model pre-save

    let admin = await User.findOne({ email });
    if (admin) {
      if (admin.role !== "admin") {
        admin.role = "admin";
        if (password && password !== "password") {
          admin.password = password; // triggers re-hash
        }
        await admin.save();
        console.log(`Updated existing user to admin role: ${email}`);
      } else {
        console.log("Admin already exists:", email);
      }
    } else {
      admin = await User.create({
        name: "Platform Admin",
        email,
        password,
        role: "admin",
      });
      console.log(`Created new admin user: ${email}`);
    }
    await mongoose.connection.close();
    console.log("[createAdmin] Connection closed");
    process.exit(0);
  } catch (err) {
    console.error("[createAdmin] Error:", err.message);
    process.exit(1);
  }
}

createAdminUser();
