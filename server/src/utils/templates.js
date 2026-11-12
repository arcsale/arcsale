const Product = require("../models/Product");
const Service = require("../models/Service");

// Starter catalog for each launch business. When a shop is registered,
// the catalog for its business type is loaded automatically so the owner
// starts with items that fit the business instead of an empty screen.
// The owner can add, change or remove any of these afterwards.
const TEMPLATES = {
  pharmacy: {
    categories: ["Medicine", "First Aid", "Care", "Equipment"],
    products: [
      { barcode: "TMP-PH-001", category: "Medicine", expiryDate: null, name: "Paracetamol 500mg Strip of 10", price: 45, stock: 100 },
      { barcode: "TMP-PH-002", category: "Medicine", expiryDate: null, name: "Ibuprofen 400mg Tablets", price: 60, stock: 80 },
      { barcode: "TMP-PH-003", category: "Medicine", expiryDate: null, name: "Cetirizine 10mg Tablets", price: 80, stock: 60 },
      { barcode: "TMP-PH-004", category: "First Aid", expiryDate: null, name: "Bandage Roll", price: 40, stock: 120 },
      { barcode: "TMP-PH-005", category: "Care", expiryDate: null, name: "Hand Sanitizer 100ml", price: 150, stock: 50 },
      { barcode: "TMP-PH-006", category: "Equipment", expiryDate: null, name: "Digital Thermometer", price: 850, stock: 10 },
    ],
    services: [],
  },
  bakery: {
    categories: ["Cakes", "Breads", "Snacks", "Dairy"],
    products: [
      {
        barcode: "TMP-BK-001",
        category: "Cakes",
        name: "Chocolate Cake",
        price: 800,
        stock: 0,
        variants: [
          { barcode: "TMP-BK-001-500", label: "500g", price: 800, stock: 8 },
          { barcode: "TMP-BK-001-1K", label: "1kg", price: 1500, stock: 5 },
          { barcode: "TMP-BK-001-2K", label: "2kg", price: 2800, stock: 3 },
        ],
      },
      {
        barcode: "TMP-BK-002",
        category: "Cakes",
        name: "Vanilla Cake",
        price: 700,
        stock: 0,
        variants: [
          { barcode: "TMP-BK-002-500", label: "500g", price: 700, stock: 6 },
          { barcode: "TMP-BK-002-1K", label: "1kg", price: 1300, stock: 4 },
          { barcode: "TMP-BK-002-2K", label: "2kg", price: 2400, stock: 2 },
        ],
      },
      {
        barcode: "TMP-BK-003",
        category: "Breads",
        name: "Milk Bread",
        price: 120,
        stock: 0,
        variants: [
          { barcode: "TMP-BK-003-S", label: "400g", price: 120, stock: 30 },
          { barcode: "TMP-BK-003-L", label: "800g", price: 220, stock: 20 },
        ],
      },
      { barcode: "TMP-BK-004", category: "Snacks", name: "Cake Rusk Pack", price: 250, stock: 40 },
      { barcode: "TMP-BK-005", category: "Snacks", name: "Butter Cookies 500g", price: 350, stock: 25 },
      { barcode: "TMP-BK-006", category: "Dairy", name: "Fresh Milk 1 Litre", price: 220, stock: 30 },
    ],
    services: [],
  },
  mart: {
    categories: ["Grocery", "Dairy", "Snacks", "Household"],
    products: [
      {
        barcode: "TMP-MT-001",
        category: "Grocery",
        name: "Basmati Rice",
        price: 320,
        stock: 0,
        variants: [
          { barcode: "TMP-MT-001-1K", label: "1kg", price: 320, stock: 40 },
          { barcode: "TMP-MT-001-5K", label: "5kg", price: 1550, stock: 20 },
        ],
      },
      {
        barcode: "TMP-MT-002",
        category: "Grocery",
        name: "Cooking Oil",
        price: 580,
        stock: 0,
        variants: [
          { barcode: "TMP-MT-002-1L", label: "1 Litre", price: 580, stock: 30 },
          { barcode: "TMP-MT-002-5L", label: "5 Litre", price: 2800, stock: 12 },
        ],
      },
      { barcode: "TMP-MT-003", category: "Dairy", name: "Yogurt 500g", price: 180, stock: 40 },
      { barcode: "TMP-MT-004", category: "Snacks", name: "Biscuits Family Pack", price: 200, stock: 60 },
      { barcode: "TMP-MT-005", category: "Household", name: "Washing Powder 1kg", price: 450, stock: 25 },
      { barcode: "TMP-MT-006", category: "Grocery", name: "Sugar 1kg", price: 170, stock: 50 },
    ],
    services: [],
  },
  fastfood: {
    categories: ["Burgers", "Sides", "Drinks", "Deals"],
    products: [
      { addOns: [{ name: "Extra Cheese", price: 80 }, { name: "Extra Sauce", price: 50 }], barcode: "TMP-FF-001", category: "Burgers", name: "Zinger Burger", price: 450, stock: 50 },
      { addOns: [{ name: "Extra Cheese", price: 80 }, { name: "Extra Patty", price: 150 }], barcode: "TMP-FF-002", category: "Burgers", name: "Beef Burger", price: 380, stock: 40 },
      { addOns: [{ name: "Extra Sauce", price: 50 }], barcode: "TMP-FF-003", category: "Burgers", name: "Chicken Burger", price: 320, stock: 45 },
      { barcode: "TMP-FF-004", category: "Sides", name: "Fries Regular", price: 150, stock: 80 },
      { barcode: "TMP-FF-005", category: "Sides", name: "Fries Large", price: 220, stock: 60 },
      { barcode: "TMP-FF-006", category: "Drinks", name: "Cold Drink", price: 80, stock: 120 },
    ],
    services: [],
  },
  salon: {
    categories: ["Services"],
    products: [],
    services: [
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
  },
};

function templateFor(businessType) {
  return TEMPLATES[businessType] || null;
}

// Load the starter catalog for a tenant. Runs once at registration.
// Existing items are never duplicated.
async function applyTemplate(tenant) {
  const template = templateFor(tenant.businessType);
  if (!template) return { products: 0, services: 0 };

  let products = 0;
  let services = 0;

  if (template.products.length > 0) {
    const existingCount = await Product.countDocuments({ tenantId: tenant._id });
    if (existingCount === 0) {
      for (const item of template.products) {
        await Product.create({
          addOns: item.addOns || [],
          barcode: item.barcode,
          batchNo: "",
          category: item.category,
          expiryDate: item.expiryDate || null,
          name: item.name,
          price: item.price,
          stock: item.stock,
          tenantId: tenant._id,
          variants: item.variants || [],
        });
        products += 1;
      }
    }
  }

  if (template.services.length > 0) {
    const existingCount = await Service.countDocuments({ tenantId: tenant._id });
    if (existingCount === 0) {
      for (const item of template.services) {
        await Service.create({
          category: item.category,
          durationMinutes: item.durationMinutes,
          name: item.name,
          price: item.price,
          tenantId: tenant._id,
        });
        services += 1;
      }
    }
  }

  return { products, services };
}

module.exports = { TEMPLATES, applyTemplate, templateFor };
