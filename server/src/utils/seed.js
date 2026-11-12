const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const User = require("../models/User");

async function seed() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("MONGO_URI is not set in .env");
    process.exit(1);
  }
  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  // The seed creates only the super admin. Shops start empty, and the
  // owner adds their own products, services and branches from the app.
  // No demo shops or demo items are created here.
  const superEmail = (process.env.SEED_SUPERADMIN_EMAIL || "admin@arcsale.local").toLowerCase();
  const superPassword = process.env.SEED_SUPERADMIN_PASSWORD || "Admin12345";

  const existingAdmin = await User.findOne({ email: superEmail });
  if (!existingAdmin) {
    await User.create({
      email: superEmail,
      name: "ArcSale Admin",
      password: superPassword,
      role: "superadmin",
      tenantId: null,
    });
    console.log("Super admin created:", superEmail);
  } else {
    console.log("Super admin already exists:", superEmail);
  }

  console.log("Seed complete. New shops start empty, add them from the admin dashboard.");
}

if (require.main === module) {
  seed()
    .then(() => mongoose.disconnect())
    .catch((error) => {
      console.error("Seed failed:", error.message);
      process.exit(1);
    });
}

module.exports = { seed };
