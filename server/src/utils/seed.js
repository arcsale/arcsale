const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const Branch = require("../models/Branch");
const Product = require("../models/Product");
const Service = require("../models/Service");
const Tenant = require("../models/Tenant");
const User = require("../models/User");

const demoProducts = {
  "city-pharmacy": [
    { barcode: "8961000010101", batchNo: "BATCH-101", category: "Medicine", expiryDate: new Date("2027-06-30"), name: "Paracetamol 500mg Strip of 10", price: 45, stock: 120 },
    { barcode: "8961000010102", batchNo: "BATCH-102", category: "Medicine", expiryDate: new Date("2027-03-31"), name: "Amoxicillin 250mg Capsules", price: 120, stock: 60 },
    { barcode: "8961000010103", batchNo: "BATCH-103", category: "Medicine", expiryDate: new Date("2026-12-31"), name: "Ibuprofen 400mg Tablets", price: 60, stock: 80 },
    { barcode: "8961000010104", batchNo: "BATCH-104", category: "Medicine", expiryDate: new Date("2027-09-30"), name: "Cetirizine 10mg Tablets", price: 80, stock: 90 },
    { barcode: "8961000010105", batchNo: "BATCH-105", category: "Medicine", expiryDate: new Date("2027-01-31"), name: "Vitamin C 1000mg Tablets", price: 350, stock: 40 },
    { barcode: "8961000010106", batchNo: "BATCH-106", category: "Equipment", expiryDate: null, name: "Digital Thermometer", price: 850, stock: 12 },
    { barcode: "8961000010107", batchNo: "BATCH-107", category: "First Aid", expiryDate: null, name: "Bandage Roll", price: 40, stock: 150 },
    { barcode: "8961000010108", batchNo: "BATCH-108", category: "Medicine", expiryDate: new Date("2026-11-30"), name: "ORS Sachet", price: 30, stock: 200 },
    { barcode: "8961000010109", batchNo: "BATCH-109", category: "Medicine", expiryDate: new Date("2027-05-31"), name: "Cough Syrup 120ml", price: 180, stock: 35 },
    { barcode: "8961000010110", batchNo: "BATCH-110", category: "Care", expiryDate: new Date("2027-08-31"), name: "Hand Sanitizer 100ml", price: 150, stock: 55 },
  ],
  "burger-bites": [
    { barcode: "8962000020201", category: "Burgers", name: "Zinger Burger", price: 450, stock: 50, addOns: [{ name: "Extra Cheese", price: 80 }, { name: "Extra Sauce", price: 50 }] },
    { barcode: "8962000020202", category: "Burgers", name: "Beef Burger", price: 380, stock: 40, addOns: [{ name: "Extra Cheese", price: 80 }, { name: "Extra Patty", price: 150 }] },
    { barcode: "8962000020203", category: "Burgers", name: "Chicken Burger", price: 320, stock: 45, addOns: [{ name: "Extra Sauce", price: 50 }] },
    { barcode: "8962000020204", category: "Sides", name: "Fries Regular", price: 150, stock: 80 },
    { barcode: "8962000020205", category: "Sides", name: "Fries Large", price: 220, stock: 60 },
    { barcode: "8962000020206", category: "Drinks", name: "Cold Drink", price: 80, stock: 120 },
    { barcode: "8962000020207", category: "Sides", name: "Chicken Nuggets 6 Piece", price: 280, stock: 30 },
    { barcode: "8962000020208", category: "Burgers", name: "Crispy Broast", price: 420, stock: 25 },
    { barcode: "8962000020209", category: "Drinks", name: "Chocolate Shake", price: 250, stock: 35 },
  ],
  "sunbeam-bakery-mart": [
    {
      barcode: "8963000030301",
      batchNo: "SB-201",
      category: "Cakes",
      expiryDate: new Date("2026-11-15"),
      name: "Chocolate Cake",
      price: 800,
      stock: 0,
      variants: [
        { barcode: "8963000030311", label: "500g", price: 800, stock: 8 },
        { barcode: "8963000030312", label: "1kg", price: 1500, stock: 5 },
        { barcode: "8963000030313", label: "2kg", price: 2800, stock: 3 },
      ],
    },
    {
      barcode: "8963000030302",
      batchNo: "SB-202",
      category: "Cakes",
      expiryDate: new Date("2026-11-15"),
      name: "Vanilla Cake",
      price: 700,
      stock: 0,
      variants: [
        { barcode: "8963000030321", label: "500g", price: 700, stock: 6 },
        { barcode: "8963000030322", label: "1kg", price: 1300, stock: 4 },
        { barcode: "8963000030323", label: "2kg", price: 2400, stock: 2 },
      ],
    },
    {
      barcode: "8963000030303",
      batchNo: "SB-203",
      category: "Breads",
      expiryDate: new Date("2026-11-12"),
      name: "Milk Bread",
      price: 120,
      stock: 0,
      variants: [
        { barcode: "8963000030331", label: "400g", price: 120, stock: 30 },
        { barcode: "8963000030332", label: "800g", price: 220, stock: 20 },
      ],
    },
    {
      barcode: "8963000030304",
      batchNo: "SB-204",
      category: "Breads",
      expiryDate: new Date("2026-11-12"),
      name: "Brown Bread",
      price: 140,
      stock: 0,
      variants: [
        { barcode: "8963000030341", label: "400g", price: 140, stock: 25 },
        { barcode: "8963000030342", label: "800g", price: 260, stock: 15 },
      ],
    },
    { barcode: "8963000030305", batchNo: "SB-205", category: "Snacks", expiryDate: new Date("2027-02-28"), name: "Cake Rusk Pack", price: 250, stock: 40 },
    { barcode: "8963000030306", batchNo: "SB-206", category: "Snacks", expiryDate: new Date("2027-01-31"), name: "Butter Cookies 500g", price: 350, stock: 25 },
    { barcode: "8963000030307", batchNo: "SB-207", category: "Dairy", expiryDate: new Date("2026-11-11"), name: "Fresh Milk 1 Litre", price: 220, stock: 30 },
    { barcode: "8963000030308", batchNo: "SB-208", category: "Dairy", expiryDate: new Date("2026-11-20"), name: "Yogurt 500g", price: 180, stock: 35 },
    { barcode: "8963000030309", batchNo: "SB-209", category: "Snacks", expiryDate: new Date("2027-03-31"), name: "Chocolate Biscuits Family Pack", price: 300, stock: 45 },
    { barcode: "8963000030310", batchNo: "SB-210", category: "Cakes", expiryDate: new Date("2026-11-15"), name: "Cupcake Box of 6", price: 450, stock: 12 },
  ],
};

const demoServices = {
  "glow-studio-salon": [
    { category: "Hair", durationMinutes: 45, name: "Haircut", price: 1500 },
    { category: "Hair", durationMinutes: 120, name: "Hair Colour", price: 5000 },
    { category: "Skin", durationMinutes: 60, name: "Facial", price: 3000 },
    { category: "Nails", durationMinutes: 45, name: "Manicure", price: 1200 },
    { category: "Nails", durationMinutes: 45, name: "Pedicure", price: 1500 },
    { category: "Makeup", durationMinutes: 180, name: "Bridal Makeup", price: 15000 },
    { category: "Skin", durationMinutes: 20, name: "Threading", price: 500 },
    { category: "Hair", durationMinutes: 30, name: "Head Massage", price: 1000 },
    { category: "Hair", durationMinutes: 30, name: "Blow Dry", price: 1200 },
  ],
};

const demoBranches = {
  "city-pharmacy": [
    { address: "Main Boulevard, Gulberg", city: "Lahore", invoicePrefix: "LHR", name: "Lahore Main", phone: "03000000011" },
    { address: "Shahrah-e-Faisal", city: "Karachi", invoicePrefix: "KHI", name: "Karachi Branch", phone: "03000000012" },
  ],
};

async function seed() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("MONGO_URI is not set in .env");
    process.exit(1);
  }
  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  const superEmail = (process.env.SEED_SUPERADMIN_EMAIL || "admin@arcsale.local").toLowerCase();
  const superPassword = process.env.SEED_SUPERADMIN_PASSWORD || "Admin12345";
  const ownerPassword = process.env.SEED_OWNER_PASSWORD || "Owner12345";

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

  const demoTenants = [
    {
      address: "Main Bazaar",
      businessType: "pharmacy",
      invoicePrefix: "CITY",
      name: "City Pharmacy",
      ownerEmail: "owner@citypharmacy.local",
      ownerName: "City Pharmacy Owner",
      phone: "03000000001",
      slug: "city-pharmacy",
      taxRate: 0,
    },
    {
      address: "Food Street",
      businessType: "fastfood",
      invoicePrefix: "BB",
      name: "Burger Bites",
      ownerEmail: "owner@burgerbites.local",
      ownerName: "Burger Bites Owner",
      phone: "03000000002",
      slug: "burger-bites",
      taxRate: 5,
    },
    {
      address: "Model Town Link Road",
      businessType: "bakery",
      invoicePrefix: "SUN",
      name: "Sunbeam Bakery and Mart",
      ownerEmail: "owner@sunbeam.local",
      ownerName: "Sunbeam Bakery Owner",
      phone: "03000000003",
      slug: "sunbeam-bakery-mart",
      taxRate: 0,
    },
    {
      address: "DHA Phase 5",
      businessType: "salon",
      invoicePrefix: "GLOW",
      name: "Glow Studio Salon",
      ownerEmail: "owner@glowstudio.local",
      ownerName: "Glow Studio Owner",
      phone: "03000000004",
      slug: "glow-studio-salon",
      taxRate: 0,
    },
  ];

  for (const demo of demoTenants) {
    let tenant = await Tenant.findOne({ slug: demo.slug });
    if (!tenant) {
      tenant = await Tenant.create({
        address: demo.address,
        businessType: demo.businessType,
        invoicePrefix: demo.invoicePrefix,
        name: demo.name,
        phone: demo.phone,
        slug: demo.slug,
        status: "active",
        taxRate: demo.taxRate,
      });
      console.log("Tenant created:", tenant.name);
    } else {
      tenant.invoicePrefix = demo.invoicePrefix;
      tenant.taxRate = demo.taxRate;
      await tenant.save();
      console.log("Tenant already exists:", tenant.name);
    }

    const existingOwner = await User.findOne({ email: demo.ownerEmail });
    if (!existingOwner) {
      await User.create({
        email: demo.ownerEmail,
        name: demo.ownerName,
        password: ownerPassword,
        role: "owner",
        tenantId: tenant._id,
      });
      console.log("Owner created:", demo.ownerEmail);
    } else {
      console.log("Owner already exists:", demo.ownerEmail);
    }

    const products = demoProducts[demo.slug] || [];
    for (const item of products) {
      const existingProduct = await Product.findOne({ tenantId: tenant._id, barcode: item.barcode });
      if (!existingProduct) {
        await Product.create({
          addOns: item.addOns || [],
          barcode: item.barcode,
          batchNo: item.batchNo || "",
          category: item.category,
          expiryDate: item.expiryDate || null,
          name: item.name,
          price: item.price,
          stock: item.stock,
          tenantId: tenant._id,
          variants: item.variants || [],
        });
      }
    }
    console.log(`Products ready for ${tenant.name}:`, products.length);

    const services = demoServices[demo.slug] || [];
    for (const item of services) {
      const existingService = await Service.findOne({ tenantId: tenant._id, name: item.name });
      if (!existingService) {
        await Service.create({
          category: item.category,
          durationMinutes: item.durationMinutes,
          name: item.name,
          price: item.price,
          tenantId: tenant._id,
        });
      }
    }
    if (services.length > 0) console.log(`Services ready for ${tenant.name}:`, services.length);

    const branches = demoBranches[demo.slug] || [];
    for (const item of branches) {
      const existingBranch = await Branch.findOne({ tenantId: tenant._id, name: item.name });
      if (!existingBranch) {
        await Branch.create({
          address: item.address,
          city: item.city,
          invoicePrefix: item.invoicePrefix,
          name: item.name,
          phone: item.phone,
          tenantId: tenant._id,
        });
      }
    }
    if (branches.length > 0) console.log(`Branches ready for ${tenant.name}:`, branches.length);
  }

  const cashierEmail = "cashier@citypharmacy.local";
  const cashierPassword = process.env.SEED_CASHIER_PASSWORD || "Cashier12345";
  const cityTenant = await Tenant.findOne({ slug: "city-pharmacy" });
  const existingCashier = await User.findOne({ email: cashierEmail });
  if (!existingCashier && cityTenant) {
    await User.create({
      email: cashierEmail,
      name: "City Pharmacy Cashier",
      password: cashierPassword,
      role: "cashier",
      tenantId: cityTenant._id,
    });
    console.log("Cashier created:", cashierEmail);
  } else {
    console.log("Cashier already exists:", cashierEmail);
  }

  console.log("Seed complete. Change the seed passwords before real use.");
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
