const { MongoMemoryServer } = require("mongodb-memory-server");
const Branch = require("../models/Branch");
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const Service = require("../models/Service");
const Tenant = require("../models/Tenant");
const User = require("../models/User");

// Test fixtures only. The production seed creates just the super admin.
// These shops mirror the old demo catalog so the API checks below have
// real products, variants, services and branches to work with. They
// exist only inside the in-memory test database.
async function createFixtures() {
  const shops = [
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
      branches: [
        { address: "Main Boulevard, Gulberg", city: "Lahore", invoicePrefix: "LHR", name: "Lahore Main", phone: "03000000011" },
        { address: "Shahrah-e-Faisal", city: "Karachi", invoicePrefix: "KHI", name: "Karachi Branch", phone: "03000000012" },
      ],
      products: [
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
      products: [
        { addOns: [{ name: "Extra Cheese", price: 80 }, { name: "Extra Sauce", price: 50 }], barcode: "8962000020201", category: "Burgers", name: "Zinger Burger", price: 450, stock: 50 },
        { addOns: [{ name: "Extra Cheese", price: 80 }, { name: "Extra Patty", price: 150 }], barcode: "8962000020202", category: "Burgers", name: "Beef Burger", price: 380, stock: 40 },
        { addOns: [{ name: "Extra Sauce", price: 50 }], barcode: "8962000020203", category: "Burgers", name: "Chicken Burger", price: 320, stock: 45 },
        { barcode: "8962000020204", category: "Sides", name: "Fries Regular", price: 150, stock: 80 },
        { barcode: "8962000020205", category: "Sides", name: "Fries Large", price: 220, stock: 60 },
        { barcode: "8962000020206", category: "Drinks", name: "Cold Drink", price: 80, stock: 120 },
        { barcode: "8962000020207", category: "Sides", name: "Chicken Nuggets 6 Piece", price: 280, stock: 30 },
        { barcode: "8962000020208", category: "Burgers", name: "Crispy Broast", price: 420, stock: 25 },
        { barcode: "8962000020209", category: "Drinks", name: "Chocolate Shake", price: 250, stock: 35 },
      ],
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
      products: [
        { barcode: "8963000030301", batchNo: "SB-201", category: "Cakes", expiryDate: new Date("2026-11-15"), name: "Chocolate Cake", price: 800, stock: 0, variants: [{ barcode: "8963000030311", label: "500g", price: 800, stock: 8 }, { barcode: "8963000030312", label: "1kg", price: 1500, stock: 5 }, { barcode: "8963000030313", label: "2kg", price: 2800, stock: 3 }] },
        { barcode: "8963000030302", batchNo: "SB-202", category: "Cakes", expiryDate: new Date("2026-11-15"), name: "Vanilla Cake", price: 700, stock: 0, variants: [{ barcode: "8963000030321", label: "500g", price: 700, stock: 6 }, { barcode: "8963000030322", label: "1kg", price: 1300, stock: 4 }, { barcode: "8963000030323", label: "2kg", price: 2400, stock: 2 }] },
        { barcode: "8963000030303", batchNo: "SB-203", category: "Breads", expiryDate: new Date("2026-11-12"), name: "Milk Bread", price: 120, stock: 0, variants: [{ barcode: "8963000030331", label: "400g", price: 120, stock: 30 }, { barcode: "8963000030332", label: "800g", price: 220, stock: 20 }] },
        { barcode: "8963000030304", batchNo: "SB-204", category: "Breads", expiryDate: new Date("2026-11-12"), name: "Brown Bread", price: 140, stock: 0, variants: [{ barcode: "8963000030341", label: "400g", price: 140, stock: 25 }, { barcode: "8963000030342", label: "800g", price: 260, stock: 15 }] },
        { barcode: "8963000030305", batchNo: "SB-205", category: "Snacks", expiryDate: new Date("2027-02-28"), name: "Cake Rusk Pack", price: 250, stock: 40 },
        { barcode: "8963000030306", batchNo: "SB-206", category: "Snacks", expiryDate: new Date("2027-01-31"), name: "Butter Cookies 500g", price: 350, stock: 25 },
        { barcode: "8963000030307", batchNo: "SB-207", category: "Dairy", expiryDate: new Date("2026-11-11"), name: "Fresh Milk 1 Litre", price: 220, stock: 30 },
        { barcode: "8963000030308", batchNo: "SB-208", category: "Dairy", expiryDate: new Date("2026-11-20"), name: "Yogurt 500g", price: 180, stock: 35 },
        { barcode: "8963000030309", batchNo: "SB-209", category: "Snacks", expiryDate: new Date("2027-03-31"), name: "Chocolate Biscuits Family Pack", price: 300, stock: 45 },
        { barcode: "8963000030310", batchNo: "SB-210", category: "Cakes", expiryDate: new Date("2026-11-15"), name: "Cupcake Box of 6", price: 450, stock: 12 },
      ],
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
  ];

  for (const shop of shops) {
    const tenant = await Tenant.create({
      address: shop.address,
      businessType: shop.businessType,
      invoicePrefix: shop.invoicePrefix,
      name: shop.name,
      phone: shop.phone,
      slug: shop.slug,
      status: "active",
      taxRate: shop.taxRate,
    });
    await User.create({
      email: shop.ownerEmail,
      name: shop.ownerName,
      password: "Owner12345",
      role: "owner",
      tenantId: tenant._id,
    });
    for (const item of shop.products || []) {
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
    for (const item of shop.services || []) {
      await Service.create({
        category: item.category,
        durationMinutes: item.durationMinutes,
        name: item.name,
        price: item.price,
        tenantId: tenant._id,
      });
    }
    for (const item of shop.branches || []) {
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

  const cityTenant = await Tenant.findOne({ slug: "city-pharmacy" });
  await User.create({
    email: "cashier@citypharmacy.local",
    name: "City Pharmacy Cashier",
    password: "Cashier12345",
    role: "cashier",
    tenantId: cityTenant._id,
  });
}


async function main() {
  const results = [];
  function check(name, ok, detail) {
    results.push({ detail: detail || "", name, ok });
    console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` ${detail}` : ""}`);
  }

  const mongod = await MongoMemoryServer.create({ instance: { dbName: "arcsale" } });
  process.env.MONGO_URI = mongod.getUri("arcsale");
  process.env.JWT_SECRET = "verify-test-secret";
  process.env.FRONTEND_URL = "http://localhost:5173";
  process.env.SEED_SUPERADMIN_EMAIL = "admin@arcsale.local";
  process.env.SEED_SUPERADMIN_PASSWORD = "Admin12345";
  process.env.SEED_OWNER_PASSWORD = "Owner12345";

  const { app, connectDb } = require("../index");
  await connectDb(process.env.MONGO_URI);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(path, options) {
    const mergedHeaders = { "Content-Type": "application/json", ...(options && options.headers ? options.headers : {}) };
    const { headers: _ignored, ...rest } = options || {};
    const res = await fetch(`${base}${path}`, { ...rest, headers: mergedHeaders });
    let body = {};
    try {
      body = await res.json();
    } catch (error) {
      body = {};
    }
    return { body, status: res.status };
  }

  try {
    const health = await call("/api/health");
    check("health endpoint reports connected database", health.status === 200 && health.body.database === "connected");

    const { seed } = require("./seed");
    await seed();
    check(
      "seed creates only the super admin",
      (await Tenant.countDocuments()) === 0 &&
        (await Product.countDocuments()) === 0 &&
        (await Service.countDocuments()) === 0 &&
        (await User.countDocuments()) === 1,
      "no demo shops or items, the owner adds them"
    );

    // Test fixtures only. The production seed creates just the admin;
    // the shops below exist only inside this in-memory test database.
    await createFixtures();

    const badLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "admin@arcsale.local", password: "WrongPassword1" }),
      method: "POST",
    });
    check("login rejects wrong password", badLogin.status === 401);

    const adminLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "admin@arcsale.local", password: "Admin12345" }),
      method: "POST",
    });
    const adminToken = adminLogin.body.token;
    check("super admin login returns a token", adminLogin.status === 200 && Boolean(adminToken));

    const noAuth = await call("/api/tenants");
    check("tenant list rejects request without login", noAuth.status === 401);

    const created = await call("/api/tenants", {
      body: JSON.stringify({
        address: "Model Town",
        businessType: "salon",
        name: "Rose Salon",
        ownerEmail: "owner@rosesalon.local",
        ownerName: "Rose Salon Owner",
        ownerPassword: "Owner12345",
        phone: "03000000003",
      }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check(
      "super admin creates tenant with slug and owner",
      created.status === 201 && created.body.tenant.slug === "rose-salon" && created.body.link === "/t/rose-salon",
      created.body.message || ""
    );

    const list = await call("/api/tenants", { headers: { Authorization: `Bearer ${adminToken}` } });
    check("tenant list shows 5 tenants", list.status === 200 && list.body.tenants.length === 5, `count=${list.body.tenants ? list.body.tenants.length : 0}`);

    // Regression check for the live bug where a shop link was shown and
    // copied as a bare path (/t/al-imran), which fails with a DNS error
    // when pasted into a new tab. Every displayed shop link must be a
    // full URL built from the page origin.
    const fs = require("fs");
    const path = require("path");
    const adminSource = fs.readFileSync(
      path.join(__dirname, "..", "..", "..", "client", "src", "pages", "AdminDashboard.jsx"),
      "utf8"
    );
    check(
      "admin dashboard shows absolute shop links",
      adminSource.includes("absoluteShopLink") &&
        !adminSource.includes("Shop link: /t/") &&
        !adminSource.includes("{registerSuccess.link}</p>") &&
        !adminSource.includes("previewSlug ? `/t/"),
      "displayed and copied links must carry the site origin"
    );

    // A shop personal link must open only that shop POS, for every role
    // including super admin, so the POS header must carry no admin
    // navigation at all. Admin pages stay reachable from /admin only.
    const posSource = fs.readFileSync(
      path.join(__dirname, "..", "..", "..", "client", "src", "pages", "TenantPos.jsx"),
      "utf8"
    );
    check(
      "shop POS header has no admin navigation",
      !posSource.includes('to="/admin') &&
        !posSource.includes("Admin Home") &&
        !posSource.includes("All Shops"),
      "Admin Home and All Shops must never appear on /t/:slug"
    );

    // Shop profile art must be the colorful photos, not the flat SVG
    // icons. The photos are embedded as data URIs in
    // client/src/assets/brandImages.js so the live site needs no separate
    // image files; the source JPEGs also stay in client/public/shop-art
    // for the final zip. ShopArt renders them with the SVG only as a
    // fallback.
    const brandImagesSource = fs.readFileSync(
      path.join(__dirname, "..", "..", "..", "client", "src", "assets", "brandImages.js"),
      "utf8"
    );
    const shopArtPresent =
      ["bakery", "fastfood", "mart", "pharmacy", "salon"].every((type) =>
        brandImagesSource.includes(`${type}: "data:image/jpeg;base64,`)
      ) && brandImagesSource.includes('ARCSALE_LOGO = "data:image/png;base64,');
    const shopArtSource = fs.readFileSync(
      path.join(__dirname, "..", "..", "..", "client", "src", "components", "ShopArt.jsx"),
      "utf8"
    );
    check(
      "shop profile photos exist for all five business types",
      shopArtPresent,
      "client/public/shop-art must hold bakery, fastfood, mart, pharmacy and salon photos"
    );
    check(
      "ShopArt renders photos with SVG fallback",
      shopArtSource.includes("SHOP_PHOTOS") &&
        shopArtSource.includes("brandImages") &&
        shopArtSource.includes("<img") &&
        shopArtSource.includes("onError"),
      "photos first, SVG only when a photo fails to load"
    );

    // Every shop POS header offers Arcignite Support, opening arcignite.com
    // in a new tab, and the admin support section links there too.
    const tenantPosSource = fs.readFileSync(
      path.join(__dirname, "..", "..", "..", "client", "src", "pages", "TenantPos.jsx"),
      "utf8"
    );
    check(
      "Shop POS header has Arcignite Support link",
      tenantPosSource.includes("Arcignite Support") &&
        tenantPosSource.includes("https://arcignite.com/") &&
        tenantPosSource.includes('target="_blank"'),
      "every shop links to arcignite.com"
    );

    // A new shop starts empty, and the Add Product and Add Service forms
    // offer the categories for the shop business type instead of a free
    // text field, with Other for a custom category.
    const categoriesSource = fs.readFileSync(
      path.join(__dirname, "..", "..", "..", "client", "src", "categories.js"),
      "utf8"
    );
    const salonSource = fs.readFileSync(
      path.join(__dirname, "..", "..", "..", "client", "src", "components", "SalonTab.jsx"),
      "utf8"
    );
    check(
      "category lists cover every business type",
      categoriesSource.includes('"Medicine"') &&
        categoriesSource.includes('"Burgers"') &&
        categoriesSource.includes('"Cakes"') &&
        categoriesSource.includes('"Hair"') &&
        categoriesSource.includes('"General"'),
      "pharmacy, fast food, bakery, salon and generic lists must exist"
    );
    check(
      "add product and add service use the category dropdown",
      posSource.includes("CategorySelect") &&
        posSource.includes("categoriesFor") &&
        salonSource.includes("CategorySelect"),
      "free text category field must be replaced by the dropdown"
    );

    const publicTenant = await call("/api/tenants/city-pharmacy");
    check(
      "public tenant lookup returns name and type only",
      publicTenant.status === 200 &&
        publicTenant.body.name === "City Pharmacy" &&
        publicTenant.body.businessType === "pharmacy" &&
        !("phone" in publicTenant.body) &&
        !("address" in publicTenant.body)
    );

    const ownerLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@citypharmacy.local", password: "Owner12345" }),
      method: "POST",
    });
    const ownerToken = ownerLogin.body.token;
    check("tenant owner login works", ownerLogin.status === 200 && Boolean(ownerToken));
    check(
      "owner login returns own shop link",
      ownerLogin.status === 200 && ownerLogin.body.user && ownerLogin.body.user.tenantSlug === "city-pharmacy"
    );

    const otherTenant = list.body.tenants.find((t) => t.slug === "burger-bites");
    // The profile endpoint loads the shop from the login itself and
    // ignores a tenant id in the query, so the forged-id check runs
    // against the product list, where tenant scoping actually applies.
    const forged = await call(`/api/products?tenantId=${otherTenant._id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("forged tenant id in query is rejected", forged.status === 403);

    const me = await call("/api/auth/me", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "owner profile shows own tenant only",
      me.status === 200 && me.body.tenant && me.body.tenant.slug === "city-pharmacy"
    );

    const ownerList = await call("/api/tenants", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check("owner cannot list all tenants", ownerList.status === 403);

    const tenantMe = await call("/api/tenants/me", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "owner shop lookup returns own shop link",
      tenantMe.status === 200 && tenantMe.body.slug === "city-pharmacy",
      `slug=${tenantMe.body.slug || "none"}`
    );

    // Admin status and summary checks.
    const summary = await call("/api/tenants/summary", { headers: { Authorization: `Bearer ${adminToken}` } });
    check(
      "admin summary reports shop totals",
      summary.status === 200 && summary.body.totalShops === 5 && summary.body.activeShops === 5 && summary.body.totalProducts >= 0,
      `total=${summary.body.totalShops} active=${summary.body.activeShops}`
    );

    const ownerSummary = await call("/api/tenants/summary", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check("owner cannot load admin summary", ownerSummary.status === 403);

    const cityTenant = list.body.tenants.find((t) => t.slug === "city-pharmacy");
    const ownerStatusChange = await call(`/api/tenants/${cityTenant._id}/status`, {
      body: JSON.stringify({ status: "disabled" }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "PATCH",
    });
    check("owner cannot change shop status", ownerStatusChange.status === 403);

    const badStatus = await call(`/api/tenants/${cityTenant._id}/status`, {
      body: JSON.stringify({ status: "paused" }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "PATCH",
    });
    check("invalid shop status is rejected", badStatus.status === 400);

    const disable = await call(`/api/tenants/${cityTenant._id}/status`, {
      body: JSON.stringify({ status: "disabled" }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "PATCH",
    });
    check("super admin deactivates a shop", disable.status === 200 && disable.body.tenant.status === "disabled");

    const disabledSummary = await call("/api/tenants/summary", { headers: { Authorization: `Bearer ${adminToken}` } });
    check(
      "summary counts update after deactivation",
      disabledSummary.status === 200 && disabledSummary.body.activeShops === 4 && disabledSummary.body.disabledShops === 1
    );

    const disabledLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@citypharmacy.local", password: "Owner12345" }),
      method: "POST",
    });
    check("deactivated shop owner login is blocked", disabledLogin.status === 403);

    const disabledPublic = await call("/api/tenants/city-pharmacy");
    check("deactivated shop public link is closed", disabledPublic.status === 404);

    const enable = await call(`/api/tenants/${cityTenant._id}/status`, {
      body: JSON.stringify({ status: "active" }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "PATCH",
    });
    check("super admin reactivates a shop", enable.status === 200 && enable.body.tenant.status === "active");

    const relogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@citypharmacy.local", password: "Owner12345" }),
      method: "POST",
    });
    check("reactivated shop owner login works again", relogin.status === 200 && Boolean(relogin.body.token));

    // Phase 2 checks: products, barcode isolation, sales, stock, invoices.
    const burgerLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@burgerbites.local", password: "Owner12345" }),
      method: "POST",
    });
    const burgerToken = burgerLogin.body.token;
    check("Burger Bites owner login works", burgerLogin.status === 200 && Boolean(burgerToken));

    const cashierLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "cashier@citypharmacy.local", password: "Cashier12345" }),
      method: "POST",
    });
    const cashierToken = cashierLogin.body.token;
    check("cashier login works", cashierLogin.status === 200 && Boolean(cashierToken));

    const cityProducts = await call("/api/products", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "City Pharmacy has 10 products",
      cityProducts.status === 200 && cityProducts.body.products.length === 10,
      `count=${cityProducts.body.products ? cityProducts.body.products.length : 0}`
    );

    const paracetamol = cityProducts.body.products.find((p) => p.barcode === "8961000010101");
    check(
      "Paracetamol has price 45 and stock 120",
      Boolean(paracetamol) && paracetamol.price === 45 && paracetamol.stock === 120
    );

    const barcodeOwn = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check(
      "barcode lookup finds Paracetamol in City Pharmacy",
      barcodeOwn.status === 200 && barcodeOwn.body.product.name.includes("Paracetamol")
    );

    const barcodeOther = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${burgerToken}` },
    });
    check("barcode from another shop is not found in Burger Bites", barcodeOther.status === 404);

    const newProduct = await call("/api/products", {
      body: JSON.stringify({ barcode: "8961000010999", category: "Care", name: "Test Cream", price: 99, stock: 2 }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("owner can add a product", newProduct.status === 201 && newProduct.body.product.barcode === "8961000010999");

    // A logged-in user can change only their own display name.
    const rename = await call("/api/auth/me", {
      body: JSON.stringify({ name: "ArcSale Admin" }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "PATCH",
    });
    check("admin can change their own display name", rename.status === 200 && rename.body.user.name === "ArcSale Admin");
    const renameEmpty = await call("/api/auth/me", {
      body: JSON.stringify({ name: "   " }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "PATCH",
    });
    check("empty display name is rejected", renameEmpty.status === 400);
    const renameNoLogin = await call("/api/auth/me", {
      body: JSON.stringify({ name: "Someone Else" }),
      method: "PATCH",
    });
    check("display name change needs a login", renameNoLogin.status === 401);

    const duplicateBarcode = await call("/api/products", {
      body: JSON.stringify({ barcode: "8961000010101", category: "Medicine", name: "Copy", price: 10, stock: 1 }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("duplicate barcode in the same shop is rejected", duplicateBarcode.status === 409);

    const cashierCreate = await call("/api/products", {
      body: JSON.stringify({ barcode: "8961000010888", category: "Care", name: "Cashier Item", price: 10, stock: 1 }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("cashier cannot add a product", cashierCreate.status === 403);

    const noAuthProducts = await call("/api/products");
    check("product list rejects request without login", noAuthProducts.status === 401);

    // A super admin working inside a shop: with the shop id they can
    // read and change that shop, exactly like its owner. Without a
    // shop id the request is refused, never run across all shops.
    const adminProducts = await call(`/api/products?tenantId=${cityTenant._id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    check(
      "super admin lists a shop products with the shop id",
      adminProducts.status === 200 && adminProducts.body.products.length === 11,
      `count=${adminProducts.body.products ? adminProducts.body.products.length : 0}`
    );

    const adminAdd = await call("/api/products", {
      body: JSON.stringify({
        barcode: "8961000010666",
        category: "Care",
        name: "Admin Added Cream",
        price: 55,
        stock: 3,
        tenantId: cityTenant._id,
      }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check("super admin can add a product to a shop", adminAdd.status === 201 && adminAdd.body.product.barcode === "8961000010666");

    const adminReturns = await call(`/api/returns?tenantId=${cityTenant._id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    check(
      "super admin lists a shop returns with the shop id",
      adminReturns.status === 200 && Array.isArray(adminReturns.body.returns)
    );

    const adminNoShop = await call("/api/products", { headers: { Authorization: `Bearer ${adminToken}` } });
    check("super admin without a shop id is refused", adminNoShop.status === 400);

    const adminBadShop = await call("/api/products?tenantId=not-an-id", {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    check("super admin with an invalid shop id is refused", adminBadShop.status === 400);

    const burgerForged = await call(`/api/products?tenantId=${cityTenant._id}`, {
      headers: { Authorization: `Bearer ${burgerToken}` },
    });
    check("owner of another shop cannot read this shop products", burgerForged.status === 403);

    const lowStock = await call("/api/products/low-stock?threshold=5", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check(
      "low stock list finds the test product",
      lowStock.status === 200 && lowStock.body.products.some((p) => p.barcode === "8961000010999")
    );

    const sale1 = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 500,
        items: [{ productId: paracetamol.id, qty: 2 }],
        paymentMethod: "cash",
      }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check(
      "cash sale creates invoice CITY-000001 with change 410",
      sale1.status === 201 &&
        sale1.body.sale.invoiceNo === "CITY-000001" &&
        sale1.body.sale.total === 90 &&
        sale1.body.sale.change === 410,
      sale1.body.message || ""
    );

    const afterSale = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("sale reduces stock 120 to 118", afterSale.status === 200 && afterSale.body.product.stock === 118);

    const oversell = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 999999,
        items: [{ productId: paracetamol.id, qty: 999 }],
        paymentMethod: "cash",
      }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("selling more than stock is blocked", oversell.status === 400);

    const afterOversell = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("blocked sale leaves stock unchanged at 118", afterOversell.status === 200 && afterOversell.body.product.stock === 118);

    const sale2 = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 100,
        items: [{ productId: paracetamol.id, qty: 1 }],
        paymentMethod: "cash",
      }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("second invoice is sequential CITY-000002", sale2.status === 201 && sale2.body.sale.invoiceNo === "CITY-000002");

    const burgerProducts = await call("/api/products", { headers: { Authorization: `Bearer ${burgerToken}` } });
    const zinger = burgerProducts.body.products.find((p) => p.barcode === "8962000020201");
    const burgerSale = await call("/api/sales", {
      body: JSON.stringify({
        discountType: "percent",
        discountValue: 10,
        items: [{ productId: zinger.id, qty: 1 }],
        paymentMethod: "card",
      }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check(
      "card sale applies 10 percent discount then 5 percent tax, total 425.25, no change",
      burgerSale.status === 201 &&
        burgerSale.body.sale.invoiceNo === "BB-000001" &&
        burgerSale.body.sale.subtotal === 450 &&
        burgerSale.body.sale.discount === 45 &&
        burgerSale.body.sale.tax === 20.25 &&
        burgerSale.body.sale.total === 425.25 &&
        burgerSale.body.sale.change === 0,
      burgerSale.body.message || JSON.stringify(burgerSale.body.sale || {})
    );

    const citySales = await call("/api/sales", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "sales history shows only this shop sales",
      citySales.status === 200 && citySales.body.sales.length === 2,
      `count=${citySales.body.sales ? citySales.body.sales.length : 0}`
    );

    const saleByInvoice = await call("/api/sales/CITY-000001", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("sale is found by invoice number", saleByInvoice.status === 200 && saleByInvoice.body.sale.total === 90);

    const invoiceOtherTenant = await call("/api/sales/CITY-000001", {
      headers: { Authorization: `Bearer ${burgerToken}` },
    });
    check("invoice from another shop is not found", invoiceOtherTenant.status === 404);

    const cashierVoid = await call(`/api/sales/${sale1.body.sale.id}/void`, {
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("cashier cannot void a sale", cashierVoid.status === 403);

    const voided = await call(`/api/sales/${sale1.body.sale.id}/void`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("owner voids a sale", voided.status === 200 && voided.body.sale.status === "voided");

    const afterVoid = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("void restores stock to 119", afterVoid.status === 200 && afterVoid.body.product.stock === 119);

    // Units: a mart sells sugar by the kg and oil by the liter, a
    // pharmacy sells medicine by the strip. Fractions are allowed for
    // kg, gram, liter and ml only; whole-number units reject them.
    const martShop = await call("/api/tenants", {
      body: JSON.stringify({
        address: "Jhang Road",
        businessType: "mart",
        name: "Malik Mart",
        ownerEmail: "owner@malikmart.local",
        ownerName: "Malik Mart Owner",
        ownerPassword: "Owner12345",
        phone: "03000000005",
      }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check("super admin creates a mart shop", martShop.status === 201 && martShop.body.tenant.slug === "malik-mart");

    const martLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@malikmart.local", password: "Owner12345" }),
      method: "POST",
    });
    const martToken = martLogin.body.token;
    check("mart owner login works", martLogin.status === 200 && Boolean(martToken));

    const sugar = await call("/api/products", {
      body: JSON.stringify({ barcode: "8964000040401", category: "Grocery", name: "Sugar", price: 200, stock: 50, unit: "kg" }),
      headers: { Authorization: `Bearer ${martToken}` },
      method: "POST",
    });
    check("mart product can be created with unit kg", sugar.status === 201 && sugar.body.product.unit === "kg");

    const badUnit = await call("/api/products", {
      body: JSON.stringify({ barcode: "8964000040409", category: "Grocery", name: "Bad Unit Item", price: 10, stock: 1, unit: "sack" }),
      headers: { Authorization: `Bearer ${martToken}` },
      method: "POST",
    });
    check("an invalid unit is rejected", badUnit.status === 400);

    const oil = await call("/api/products", {
      body: JSON.stringify({ barcode: "8964000040402", category: "Grocery", name: "Cooking Oil", price: 600, stock: 20, unit: "liter" }),
      headers: { Authorization: `Bearer ${martToken}` },
      method: "POST",
    });
    check("mart product can be created with unit liter", oil.status === 201 && oil.body.product.unit === "liter");

    const kgSale = await call("/api/sales", {
      body: JSON.stringify({ cashReceived: 500, items: [{ productId: sugar.body.product.id, qty: 1.5 }], paymentMethod: "cash" }),
      headers: { Authorization: `Bearer ${martToken}` },
      method: "POST",
    });
    check(
      "fractional sale of 1.5 kg totals Rs 300 with unit kg on the item",
      kgSale.status === 201 &&
        kgSale.body.sale.total === 300 &&
        kgSale.body.sale.items[0].qty === 1.5 &&
        kgSale.body.sale.items[0].unit === "kg",
      kgSale.body.message || ""
    );

    const sugarAfter = await call("/api/products/barcode/8964000040401", {
      headers: { Authorization: `Bearer ${martToken}` },
    });
    check("fractional sale reduces stock 50 to 48.5 kg", sugarAfter.status === 200 && sugarAfter.body.product.stock === 48.5);

    const kgOversell = await call("/api/sales", {
      body: JSON.stringify({ cashReceived: 999999, items: [{ productId: sugar.body.product.id, qty: 100 }], paymentMethod: "cash" }),
      headers: { Authorization: `Bearer ${martToken}` },
      method: "POST",
    });
    check("selling more kg than stock is blocked", kgOversell.status === 400);

    const wholeFraction = await call("/api/sales", {
      body: JSON.stringify({ cashReceived: 500, items: [{ productId: paracetamol.id, qty: 1.5 }], paymentMethod: "cash" }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("a whole-number unit rejects a fractional quantity", wholeFraction.status === 400);

    const kgReturn = await call("/api/returns", {
      body: JSON.stringify({ invoiceNo: kgSale.body.sale.invoiceNo, items: [{ productId: sugar.body.product.id, qty: 0.5 }] }),
      headers: { Authorization: `Bearer ${martToken}` },
      method: "POST",
    });
    check(
      "a fractional return of 0.5 kg refunds Rs 100",
      kgReturn.status === 201 && kgReturn.body.return.refundAmount === 100 && kgReturn.body.return.items[0].unit === "kg",
      kgReturn.body.message || JSON.stringify(kgReturn.body)
    );

    const sugarAfterReturn = await call("/api/products/barcode/8964000040401", {
      headers: { Authorization: `Bearer ${martToken}` },
    });
    check("fractional return restores stock to 49 kg", sugarAfterReturn.status === 200 && sugarAfterReturn.body.product.stock === 49);

    const strip = await call("/api/products", {
      body: JSON.stringify({ barcode: "8961000010888", category: "Medicine", name: "Aspirin Strip", price: 60, stock: 30, unit: "strip" }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("pharmacy product can be created with unit strip", strip.status === 201 && strip.body.product.unit === "strip");

    const stripSale = await call("/api/sales", {
      body: JSON.stringify({ cashReceived: 500, items: [{ productId: strip.body.product.id, qty: 2 }], paymentMethod: "cash" }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check(
      "sale of 2 strips totals Rs 120 with unit strip",
      stripSale.status === 201 && stripSale.body.sale.total === 120 && stripSale.body.sale.items[0].unit === "strip",
      stripSale.body.message || ""
    );

    check("existing products default to piece", paracetamol.unit === "piece");

    const receiptSource = fs.readFileSync(
      path.join(__dirname, "..", "..", "..", "client", "src", "components", "Receipt.jsx"),
      "utf8"
    );
    check(
      "receipt shows invoice, units, totals and Powered by Arcignite",
      receiptSource.includes("sale.invoiceNo") &&
        receiptSource.includes("qtyText") &&
        receiptSource.includes("cashierName") &&
        receiptSource.includes("branchName") &&
        receiptSource.includes("tenant.footer") &&
        receiptSource.includes("Powered by Arcignite"),
      "branding on top, item table with units, totals, footer at the bottom"
    );

    const forgedSale = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 100,
        items: [{ productId: paracetamol.id, qty: 1 }],
        paymentMethod: "cash",
        tenantId: burgerLogin.body.user.tenantId,
      }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("forged tenant id in sale body is rejected", forgedSale.status === 403);

    const held = await call("/api/held-orders", {
      body: JSON.stringify({ items: [{ productId: paracetamol.id, qty: 1 }], note: "Waiting customer" }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("order can be held", held.status === 201 && Boolean(held.body.heldOrder));

    const heldList = await call("/api/held-orders", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "held orders list shows the held order",
      heldList.status === 200 && heldList.body.heldOrders.length === 1
    );

    const heldRemoved = await call(`/api/held-orders/${held.body.heldOrder.id}`, {
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "DELETE",
    });
    check("held order can be removed", heldRemoved.status === 200);

    // Phase 3 and 4 checks: returns, reports, categories, bookings,
    // variants, branches and stock transfers.
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const sunbeamLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@sunbeam.local", password: "Owner12345" }),
      method: "POST",
    });
    const sunbeamToken = sunbeamLogin.body.token;
    check("Sunbeam Bakery owner login works", sunbeamLogin.status === 200 && Boolean(sunbeamToken));

    const glowLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@glowstudio.local", password: "Owner12345" }),
      method: "POST",
    });
    const glowToken = glowLogin.body.token;
    check("Glow Studio Salon owner login works", glowLogin.status === 200 && Boolean(glowToken));

    const roseLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@rosesalon.local", password: "Owner12345" }),
      method: "POST",
    });
    const roseToken = roseLogin.body.token;
    check("Rose Salon owner login works", roseLogin.status === 200 && Boolean(roseToken));

    const sunbeamProducts = await call("/api/products", { headers: { Authorization: `Bearer ${sunbeamToken}` } });
    check(
      "Sunbeam Bakery has 10 products",
      sunbeamProducts.status === 200 && sunbeamProducts.body.products.length === 10,
      `count=${sunbeamProducts.body.products ? sunbeamProducts.body.products.length : 0}`
    );
    const chocCake = sunbeamProducts.body.products.find((p) => p.name === "Chocolate Cake");
    check(
      "Chocolate Cake has 3 size variants",
      Boolean(chocCake) && chocCake.variants.length === 3 && chocCake.variants.some((v) => v.label === "1kg" && v.stock === 5)
    );

    const glowServices = await call("/api/services", { headers: { Authorization: `Bearer ${glowToken}` } });
    check(
      "Glow Studio Salon has 9 services",
      glowServices.status === 200 && glowServices.body.services.length === 9,
      `count=${glowServices.body.services ? glowServices.body.services.length : 0}`
    );

    const roseServices = await call("/api/services", { headers: { Authorization: `Bearer ${roseToken}` } });
    check(
      "new salon starts with no services",
      roseServices.status === 200 && roseServices.body.services.length === 0,
      `count=${roseServices.body.services ? roseServices.body.services.length : 0}`
    );

    const roseProducts = await call("/api/products", { headers: { Authorization: `Bearer ${roseToken}` } });
    check(
      "new shop starts with no products",
      roseProducts.status === 200 && roseProducts.body.products.length === 0,
      `count=${roseProducts.body.products ? roseProducts.body.products.length : 0}`
    );

    // Returns: partial return refunds and restocks, full return closes it.
    const returnSale = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 500,
        items: [{ productId: paracetamol.id, qty: 2 }],
        paymentMethod: "cash",
      }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check(
      "sale for return test created, total 90",
      returnSale.status === 201 && returnSale.body.sale.total === 90,
      returnSale.body.message || ""
    );
    const returnInvoice = returnSale.body.sale.invoiceNo;

    const partialReturn = await call("/api/returns", {
      body: JSON.stringify({
        invoiceNo: returnInvoice,
        items: [{ productId: paracetamol.id, qty: 1 }],
        reason: "Customer changed mind",
      }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check(
      "partial return refunds 45 and marks sale partially returned",
      partialReturn.status === 201 &&
        partialReturn.body.return.refundAmount === 45 &&
        partialReturn.body.saleStatus === "partially-returned",
      partialReturn.body.message || JSON.stringify(partialReturn.body)
    );

    const afterPartial = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("partial return restores stock by 1", afterPartial.status === 200 && afterPartial.body.product.stock === 118);

    const crossTenantReturn = await call("/api/returns", {
      body: JSON.stringify({ invoiceNo: returnInvoice, items: [{ productId: paracetamol.id, qty: 1 }] }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check("return of another shop invoice fails", crossTenantReturn.status === 404);

    const forgedReturn = await call("/api/returns", {
      body: JSON.stringify({
        invoiceNo: returnInvoice,
        items: [{ productId: paracetamol.id, qty: 1 }],
        tenantId: burgerLogin.body.user.tenantId,
      }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("forged tenant id in return body is rejected", forgedReturn.status === 403);

    const overReturn = await call("/api/returns", {
      body: JSON.stringify({ invoiceNo: returnInvoice, items: [{ productId: paracetamol.id, qty: 5 }] }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("returning more than the remaining quantity is blocked", overReturn.status === 400);

    const fullReturn = await call("/api/returns", {
      body: JSON.stringify({ invoiceNo: returnInvoice, items: [{ productId: paracetamol.id, qty: 1 }] }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check(
      "full return refunds the rest and marks sale returned",
      fullReturn.status === 201 && fullReturn.body.return.refundAmount === 45 && fullReturn.body.saleStatus === "returned",
      fullReturn.body.message || ""
    );

    const afterFull = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("full return restores stock to 119", afterFull.status === 200 && afterFull.body.product.stock === 119);

    const returnsList = await call("/api/returns", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "returns list shows the two returns for this shop",
      returnsList.status === 200 && returnsList.body.returns.length === 2,
      `count=${returnsList.body.returns ? returnsList.body.returns.length : 0}`
    );
    const burgerReturns = await call("/api/returns", { headers: { Authorization: `Bearer ${burgerToken}` } });
    check("returns list is empty for another shop", burgerReturns.status === 200 && burgerReturns.body.returns.length === 0);

    const daily = await call(`/api/reports/daily?date=${today}`, { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "daily report totals match, returns 90, net equals sales minus returns",
      daily.status === 200 &&
        daily.body.returnsTotal === 90 &&
        daily.body.net === daily.body.salesTotal - daily.body.returnsTotal &&
        Array.isArray(daily.body.perBranch),
      JSON.stringify(daily.body)
    );

    const lowReport = await call("/api/reports/low-stock?threshold=5", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "low stock report finds the test product",
      lowReport.status === 200 && lowReport.body.products.some((p) => p.barcode === "8961000010999")
    );

    const productWise = await call("/api/reports/product-wise", { headers: { Authorization: `Bearer ${ownerToken}` } });
    const paraWise = productWise.body.products
      ? productWise.body.products.find((p) => String(p.productId) === String(paracetamol.id))
      : null;
    check(
      "product wise report shows Paracetamol sold 3, returned 2, net 1",
      productWise.status === 200 &&
        Boolean(paraWise) &&
        paraWise.qtySold === 3 &&
        paraWise.returnedQty === 2 &&
        paraWise.netQty === 1,
      JSON.stringify(paraWise || {})
    );

    // Pharmacy expiry: an expired product cannot be sold.
    const expiredProduct = await call("/api/products", {
      body: JSON.stringify({ barcode: "8961000010777", category: "Medicine", expiryDate: yesterday, name: "Expired Syrup", price: 50, stock: 5 }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("expired product can be added with its expiry date", expiredProduct.status === 201 && expiredProduct.body.product.expired === true);
    const expiredSale = await call("/api/sales", {
      body: JSON.stringify({ cashReceived: 100, items: [{ productId: expiredProduct.body.product.id, qty: 1 }], paymentMethod: "cash" }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("sale of an expired product is blocked", expiredSale.status === 400);

    // Bakery variant sale: 1kg cake sells from variant stock only.
    const variantSale = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 2000,
        items: [{ productId: chocCake.id, qty: 1, variantLabel: "1kg" }],
        paymentMethod: "cash",
      }),
      headers: { Authorization: `Bearer ${sunbeamToken}` },
      method: "POST",
    });
    check(
      "bakery variant sale charges the variant price 1500",
      variantSale.status === 201 && variantSale.body.sale.total === 1500 && variantSale.body.sale.invoiceNo === "SUN-000001",
      variantSale.body.message || JSON.stringify(variantSale.body)
    );
    const afterVariant = await call("/api/products", { headers: { Authorization: `Bearer ${sunbeamToken}` } });
    const chocAfter = afterVariant.body.products.find((p) => p.name === "Chocolate Cake");
    check(
      "variant sale reduces 1kg stock from 5 to 4",
      Boolean(chocAfter) && chocAfter.variants.find((v) => v.label === "1kg").stock === 4
    );

    // Bakery wastage recording reduces variant stock.
    const milkBread = afterVariant.body.products.find((p) => p.name === "Milk Bread");
    const wastage = await call("/api/wastage", {
      body: JSON.stringify({ productId: milkBread.id, qty: 2, reason: "Stale", variantLabel: "400g" }),
      headers: { Authorization: `Bearer ${sunbeamToken}` },
      method: "POST",
    });
    check("wastage is recorded", wastage.status === 201 && wastage.body.wastage.qty === 2);
    const afterWastage = await call("/api/products", { headers: { Authorization: `Bearer ${sunbeamToken}` } });
    const milkAfter = afterWastage.body.products.find((p) => p.name === "Milk Bread");
    check(
      "wastage reduces 400g stock from 30 to 28",
      Boolean(milkAfter) && milkAfter.variants.find((v) => v.label === "400g").stock === 28
    );

    // Salon bookings: staff time clash blocks, other staff is fine,
    // cancelling frees the slot again.
    const haircut = glowServices.body.services.find((s) => s.name === "Haircut");
    const booking1 = await call("/api/bookings", {
      body: JSON.stringify({ customerName: "Ayesha Khan", date: tomorrow, serviceId: haircut.id, staffName: "Ayesha", time: "10:00" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "POST",
    });
    check("salon booking is created", booking1.status === 201 && booking1.body.booking.status === "confirmed");

    const clashBooking = await call("/api/bookings", {
      body: JSON.stringify({ customerName: "Sara Ahmed", date: tomorrow, serviceId: haircut.id, staffName: "Ayesha", time: "10:30" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "POST",
    });
    check("overlapping booking for the same staff is rejected", clashBooking.status === 409);

    const otherStaffBooking = await call("/api/bookings", {
      body: JSON.stringify({ customerName: "Sara Ahmed", date: tomorrow, serviceId: haircut.id, staffName: "Sara", time: "10:30" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "POST",
    });
    check("same time with a different staff member is allowed", otherStaffBooking.status === 201);

    const cancelled = await call(`/api/bookings/${booking1.body.booking.id}`, {
      body: JSON.stringify({ status: "cancelled" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "PUT",
    });
    check("booking can be cancelled", cancelled.status === 200 && cancelled.body.booking.status === "cancelled");

    const rebook = await call("/api/bookings", {
      body: JSON.stringify({ customerName: "Bilal Raza", date: tomorrow, serviceId: haircut.id, staffName: "Ayesha", time: "10:30" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "POST",
    });
    check("cancelled slot can be booked again", rebook.status === 201);

    const completed = await call(`/api/bookings/${otherStaffBooking.body.booking.id}`, {
      body: JSON.stringify({ status: "completed" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "PUT",
    });
    check("booking can be marked complete", completed.status === 200 && completed.body.booking.status === "completed");

    // Branches: per branch invoice prefixes and branch fixed cashier.
    const lhrBranch = await call("/api/branches", {
      body: JSON.stringify({ city: "Lahore", invoicePrefix: "LHR", name: "Lahore Main", tenantId: otherTenant._id }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check("super admin creates Lahore branch with prefix LHR", lhrBranch.status === 201 && lhrBranch.body.branch.invoicePrefix === "LHR");

    const khiBranch = await call("/api/branches", {
      body: JSON.stringify({ city: "Karachi", invoicePrefix: "KHI", name: "Karachi Branch", tenantId: otherTenant._id }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check("super admin creates Karachi branch with prefix KHI", khiBranch.status === 201 && khiBranch.body.branch.invoicePrefix === "KHI");

    const lhrSale = await call("/api/sales", {
      body: JSON.stringify({
        branchId: lhrBranch.body.branch.id,
        items: [{ productId: zinger.id, qty: 1 }],
        orderType: "dine-in",
        paymentMethod: "card",
        tableNo: "5",
      }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check(
      "Lahore branch sale uses invoice prefix LHR",
      lhrSale.status === 201 && lhrSale.body.sale.invoiceNo === "LHR-000001",
      lhrSale.body.message || JSON.stringify(lhrSale.body)
    );

    const khiSale = await call("/api/sales", {
      body: JSON.stringify({ branchId: khiBranch.body.branch.id, items: [{ productId: zinger.id, qty: 1 }], paymentMethod: "card" }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check(
      "Karachi branch sale uses invoice prefix KHI",
      khiSale.status === 201 && khiSale.body.sale.invoiceNo === "KHI-000001",
      khiSale.body.message || JSON.stringify(khiSale.body)
    );

    const kitchen = await call("/api/reports/kitchen", { headers: { Authorization: `Bearer ${burgerToken}` } });
    check(
      "kitchen view shows the dine in order with table 5",
      kitchen.status === 200 &&
        kitchen.body.orders.some((o) => o.invoiceNo === "LHR-000001" && o.orderType === "dine-in" && o.tableNo === "5")
    );

    const branchCashier = await call("/api/auth/register-user", {
      body: JSON.stringify({
        branchId: lhrBranch.body.branch.id,
        email: "cashier-lhr@burgerbites.local",
        name: "Lahore Cashier",
        password: "Cashier12345",
        role: "cashier",
        tenantId: otherTenant._id,
      }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check(
      "branch cashier is created fixed to the Lahore branch",
      branchCashier.status === 201 && String(branchCashier.body.user.branchId) === String(lhrBranch.body.branch.id),
      branchCashier.body.message || ""
    );

    const lhrCashierLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "cashier-lhr@burgerbites.local", password: "Cashier12345" }),
      method: "POST",
    });
    const lhrCashierToken = lhrCashierLogin.body.token;
    const lhrCashierSale = await call("/api/sales", {
      body: JSON.stringify({ items: [{ productId: zinger.id, qty: 1 }], paymentMethod: "card" }),
      headers: { Authorization: `Bearer ${lhrCashierToken}` },
      method: "POST",
    });
    check(
      "branch cashier sale is fixed to their branch with LHR invoice",
      lhrCashierSale.status === 201 &&
        String(lhrCashierSale.body.sale.branchId) === String(lhrBranch.body.branch.id) &&
        lhrCashierSale.body.sale.invoiceNo === "LHR-000002",
      lhrCashierSale.body.message || JSON.stringify(lhrCashierSale.body)
    );

    // Stock transfer between branches is recorded.
    const transfer1 = await call("/api/branches/transfer", {
      body: JSON.stringify({ fromBranchId: null, productId: zinger.id, qty: 5, toBranchId: lhrBranch.body.branch.id }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check("stock transfer from main store to Lahore branch works", transfer1.status === 201 && transfer1.body.transfer.qty === 5);

    const lhrStock = await call(`/api/branches/${lhrBranch.body.branch.id}/stock`, {
      headers: { Authorization: `Bearer ${burgerToken}` },
    });
    check(
      "Lahore branch stock shows 5 Zinger Burgers after transfer",
      lhrStock.status === 200 && lhrStock.body.stock.some((s) => String(s.productId) === String(zinger.id) && s.stock === 5)
    );

    const transfer2 = await call("/api/branches/transfer", {
      body: JSON.stringify({ fromBranchId: lhrBranch.body.branch.id, productId: zinger.id, qty: 2, toBranchId: khiBranch.body.branch.id }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check("stock transfer from Lahore to Karachi works", transfer2.status === 201 && transfer2.body.transfer.qty === 2);

    const khiStock = await call(`/api/branches/${khiBranch.body.branch.id}/stock`, {
      headers: { Authorization: `Bearer ${burgerToken}` },
    });
    check(
      "Karachi branch stock shows 2 Zinger Burgers after transfer",
      khiStock.status === 200 && khiStock.body.stock.some((s) => String(s.productId) === String(zinger.id) && s.stock === 2)
    );

    const transferTooMuch = await call("/api/branches/transfer", {
      body: JSON.stringify({ fromBranchId: lhrBranch.body.branch.id, productId: zinger.id, qty: 99, toBranchId: khiBranch.body.branch.id }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check("transfer of more than branch stock is blocked", transferTooMuch.status === 400);

    // Demo cleanup: removes the old demo shops and starter catalog items,
    // keeps real shops and everything their owners added.
    const alImran = await call("/api/tenants", {
      body: JSON.stringify({
        address: "Main Bazaar",
        businessType: "pharmacy",
        name: "AL-IMRAN",
        ownerEmail: "owner@al-imran.local",
        ownerName: "AL-IMRAN Owner",
        ownerPassword: "Owner12345",
        phone: "03188697700",
      }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check("cleanup setup registers AL-IMRAN empty", alImran.status === 201);
    const alImranLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@al-imran.local", password: "Owner12345" }),
      method: "POST",
    });
    const alImranToken = alImranLogin.body.token;

    // A starter product left over from the old auto-load, plus a product
    // the owner added himself with his own barcode.
    const templateProduct = await call("/api/products", {
      body: JSON.stringify({ barcode: "TMP-PH-001", category: "Medicine", name: "Paracetamol 500mg Strip of 10", price: 45, stock: 100 }),
      headers: { Authorization: `Bearer ${alImranToken}` },
      method: "POST",
    });
    check("cleanup setup adds a template product to AL-IMRAN", templateProduct.status === 201);
    const ownProduct = await call("/api/products", {
      body: JSON.stringify({ barcode: "1112223334445", category: "Medicine", name: "Owner Special Syrup", price: 250, stock: 10 }),
      headers: { Authorization: `Bearer ${alImranToken}` },
      method: "POST",
    });
    check("cleanup setup adds an owner product to AL-IMRAN", ownProduct.status === 201);

    // A starter service left over in Rose Salon, plus a service the
    // owner added himself with his own name.
    const demoService = await call("/api/services", {
      body: JSON.stringify({ category: "Hair", durationMinutes: 45, name: "Haircut", price: 1500 }),
      headers: { Authorization: `Bearer ${roseToken}` },
      method: "POST",
    });
    check("cleanup setup adds a demo named service to Rose Salon", demoService.status === 201);
    const ownService = await call("/api/services", {
      body: JSON.stringify({ category: "Makeup", durationMinutes: 90, name: "Special Mehndi", price: 5000 }),
      headers: { Authorization: `Bearer ${roseToken}` },
      method: "POST",
    });
    check("cleanup setup adds an owner service to Rose Salon", ownService.status === 201);

    const citySalesBefore = await Sale.countDocuments({ tenantId: cityTenant._id });
    const { cleanupDemoData } = require("./cleanupDemo");
    const cleanupResult = await cleanupDemoData();
    check(
      "cleanup removes the 4 demo shops",
      cleanupResult.tenants === 4 &&
        (await Tenant.countDocuments({ slug: { $in: ["burger-bites", "city-pharmacy", "glow-studio-salon", "sunbeam-bakery-mart"] } })) === 0,
      `removed=${cleanupResult.tenants}`
    );
    check(
      "cleanup removes demo shop sales",
      citySalesBefore > 0 && (await Sale.countDocuments({ tenantId: cityTenant._id })) === 0,
      `before=${citySalesBefore}`
    );
    check(
      "cleanup removes template products from other shops",
      (await Product.findOne({ barcode: "TMP-PH-001" })) === null,
      `removed=${cleanupResult.demoBarcodes}`
    );
    check(
      "cleanup keeps the shop and its own products",
      (await Tenant.findOne({ slug: "al-imran" })) !== null && (await Product.findOne({ barcode: "1112223334445" })) !== null
    );
    check(
      "cleanup removes demo named services but keeps own services",
      (await Service.findOne({ name: "Haircut" })) === null && (await Service.findOne({ name: "Special Mehndi" })) !== null,
      `removed=${cleanupResult.demoServices}`
    );
    check("cleanup never removes the super admin", (await User.findOne({ email: "admin@arcsale.local" })) !== null);
    const cleanupAgain = await cleanupDemoData();
    check(
      "cleanup is idempotent",
      cleanupAgain.tenants === 0 &&
        cleanupAgain.demoBarcodes === 0 &&
        cleanupAgain.demoServices === 0 &&
        (await Tenant.findOne({ slug: "al-imran" })) !== null,
      "second run removes nothing"
    );
  } finally {
    server.close();
    await mongod.stop();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) {
    console.log("Failed checks:", failed.map((f) => f.name).join(", "));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("Verify failed:", error);
  process.exit(1);
});
