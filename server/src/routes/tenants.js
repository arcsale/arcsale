const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const { derivePrefix } = require("../utils/invoice");
const Tenant = require("../models/Tenant");
const User = require("../models/User");
const Product = require("../models/Product");
const Sale = require("../models/Sale");

const router = express.Router();

// Full details of the shop the logged in user belongs to. Used by the
// sale screen for tax, address and phone on the receipt.
router.get("/me", requireAuth, enforceTenant, requireRole(["owner", "cashier"]), async (req, res) => {
  try {
    const tenant = await Tenant.findById(req.tenantId).lean();
    if (!tenant) {
      return res.status(404).json({ message: "Shop not found" });
    }
    if (tenant.status !== "active") {
      return res.status(403).json({ message: "This shop is deactivated" });
    }
    return res.json({
      address: tenant.address,
      businessType: tenant.businessType,
      footer: tenant.footer || "",
      invoicePrefix: tenant.invoicePrefix,
      logo: tenant.logo,
      name: tenant.name,
      phone: tenant.phone,
      slug: tenant.slug,
      taxRate: tenant.taxRate,
    });
  } catch (error) {
    return res.status(500).json({ message: "Shop could not be loaded" });
  }
});

function makeSlug(name) {
  return String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

router.post("/", requireAuth, requireRole(["superadmin"]), async (req, res) => {
  try {
    const {
      address,
      businessType,
      domain,
      invoicePrefix,
      logo,
      name,
      ownerEmail,
      ownerName,
      ownerPassword,
      phone,
      slug,
      taxRate,
    } = req.body || {};

    if (!name || !businessType) {
      return res.status(400).json({ message: "Shop name and business type are required" });
    }
    if (!ownerName || !ownerEmail || !ownerPassword) {
      return res.status(400).json({ message: "Owner name, email and password are required" });
    }
    const finalSlug = slug ? makeSlug(slug) : makeSlug(name);
    if (!finalSlug) {
      return res.status(400).json({ message: "Shop name must contain letters or numbers" });
    }

    const existingSlug = await Tenant.findOne({ slug: finalSlug });
    if (existingSlug) {
      return res.status(409).json({ message: "This shop link is already used" });
    }
    const existingEmail = await User.findOne({ email: String(ownerEmail).toLowerCase().trim() });
    if (existingEmail) {
      return res.status(409).json({ message: "This owner email is already registered" });
    }

    const tenant = await Tenant.create({
      address: address || "",
      businessType,
      domain: domain || "",
      invoicePrefix: invoicePrefix ? String(invoicePrefix).toUpperCase().trim() : derivePrefix(name),
      logo: logo || "",
      name,
      phone: phone || "",
      slug: finalSlug,
      status: "active",
      taxRate: taxRate === undefined ? 0 : Number(taxRate) || 0,
    });

    const owner = await User.create({
      email: String(ownerEmail).toLowerCase().trim(),
      name: ownerName,
      password: ownerPassword,
      role: "owner",
      tenantId: tenant._id,
    });

    // A new shop starts empty. No starter products or services are
    // loaded, so the owner adds only their own items. The demo shops
    // keep their items because they come from the seed script, not
    // from registration.
    const template = { products: 0, services: 0 };

    return res.status(201).json({
      link: `/t/${tenant.slug}`,
      owner: owner.toSafeObject(),
      template,
      tenant,
    });
  } catch (error) {
    if (error && error.name === "ValidationError") {
      return res.status(400).json({ message: "Business type is not valid" });
    }
    return res.status(500).json({ message: "Shop could not be created" });
  }
});

router.get("/", requireAuth, requireRole(["superadmin"]), async (req, res) => {
  try {
    const tenants = await Tenant.find({}).sort({ createdAt: -1 }).lean();
    return res.json({ tenants });
  } catch (error) {
    return res.status(500).json({ message: "Shops could not be loaded" });
  }
});

// Admin overview: platform totals and shop health. Super admin only.
router.get("/summary", requireAuth, requireRole(["superadmin"]), async (req, res) => {
  try {
    const tenants = await Tenant.find({}).lean();
    const active = tenants.filter((t) => t.status === "active").length;
    const disabled = tenants.length - active;
    const totalProducts = await Product.countDocuments({});

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const todaySales = await Sale.find({
      createdAt: { $gte: start },
      status: { $ne: "voided" },
    }).lean();
    const todayOrders = todaySales.length;
    const todayTotal = todaySales.reduce((sum, s) => sum + (s.total || 0), 0);

    const lowStock = await Product.aggregate([
      { $match: { stock: { $lte: 5 } } },
      { $group: { _id: "$tenantId", count: { $sum: 1 } } },
    ]);
    const lowStockByTenant = {};
    for (const row of lowStock) lowStockByTenant[String(row._id)] = row.count;

    const health = tenants
      .map((t) => ({
        brandingMissing: !t.address || !t.phone,
        businessType: t.businessType,
        lowStockCount: lowStockByTenant[String(t._id)] || 0,
        name: t.name,
        slug: t.slug,
        status: t.status,
        tenantId: String(t._id),
      }))
      .filter((h) => h.lowStockCount > 0 || h.brandingMissing);

    return res.json({
      activeShops: active,
      disabledShops: disabled,
      health,
      todayOrders,
      todayTotal: Math.round(todayTotal * 100) / 100,
      totalProducts,
      totalShops: tenants.length,
    });
  } catch (error) {
    return res.status(500).json({ message: "Summary could not be loaded" });
  }
});

// Activate or deactivate a shop. Super admin only. A deactivated shop
// keeps all its data, but its staff cannot log in and its public link
// stops opening the point of sale.
router.patch("/:id/status", requireAuth, requireRole(["superadmin"]), async (req, res) => {
  try {
    const { status } = req.body || {};
    if (status !== "active" && status !== "disabled") {
      return res.status(400).json({ message: "Status must be active or disabled" });
    }
    const tenant = await Tenant.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!tenant) {
      return res.status(404).json({ message: "Shop not found" });
    }
    return res.json({ tenant });
  } catch (error) {
    return res.status(500).json({ message: "Shop status could not be changed" });
  }
});

router.get("/:slug", async (req, res) => {
  try {
    const tenant = await Tenant.findOne({ slug: req.params.slug }).lean();
    if (!tenant || tenant.status !== "active") {
      return res.status(404).json({ message: "Shop not found" });
    }
    return res.json({
      businessType: tenant.businessType,
      id: String(tenant._id),
      logo: tenant.logo,
      name: tenant.name,
      slug: tenant.slug,
    });
  } catch (error) {
    return res.status(500).json({ message: "Shop could not be loaded" });
  }
});

module.exports = router;
