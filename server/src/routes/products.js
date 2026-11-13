const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const Product = require("../models/Product");
const Tenant = require("../models/Tenant");
const { round2 } = require("../utils/money");
const { isValidUnit } = require("../utils/units");

const router = express.Router();

router.use(requireAuth, enforceTenant, requireRole(["owner", "cashier", "superadmin"]));

function tenantFilter(req) {
  return { tenantId: req.tenantId };
}

function isExpired(product) {
  if (!product.expiryDate) return false;
  const today = new Date(new Date().toISOString().slice(0, 10));
  return new Date(product.expiryDate) < today;
}

function toProductJson(product) {
  return {
    addOns: product.addOns || [],
    barcode: product.barcode,
    batchNo: product.batchNo,
    branchId: product.branchId,
    category: product.category,
    cost: product.cost,
    createdAt: product.createdAt,
    expired: isExpired(product),
    expiryDate: product.expiryDate,
    id: product._id,
    isActive: product.isActive,
    name: product.name,
    price: product.price,
    // Stock is rounded to 2 decimals so a fractional sale, for
    // example 0.5 kg, never shows a float artefact like 9.700000001.
    stock: round2(product.stock),
    tenantId: product.tenantId,
    unit: product.unit || "piece",
    variants: (product.variants || []).map((v) => {
      const plain = v && typeof v.toObject === "function" ? v.toObject() : v;
      return { ...plain, stock: round2(plain.stock) };
    }),
  };
}

// The units this shop may use depend on its business type.
async function shopBusinessType(req) {
  const tenant = await Tenant.findById(req.tenantId).select("businessType").lean();
  return tenant ? tenant.businessType : null;
}

// List products of this shop only. Optional search and category filters.
router.get("/", async (req, res) => {
  try {
    const filter = { ...tenantFilter(req), isActive: true };
    if (req.query.search) {
      filter.name = { $regex: String(req.query.search).trim(), $options: "i" };
    }
    if (req.query.category) {
      filter.category = req.query.category;
    }
    const products = await Product.find(filter).sort({ category: 1, name: 1 }).lean();
    return res.json({ products: products.map(toProductJson) });
  } catch (error) {
    return res.status(500).json({ message: "Products could not be loaded" });
  }
});

// Low stock list for this shop only.
router.get("/low-stock", async (req, res) => {
  try {
    const threshold = Math.max(0, Number(req.query.threshold) || 10);
    const products = await Product.find({
      ...tenantFilter(req),
      isActive: true,
      stock: { $lte: threshold },
    })
      .sort({ stock: 1 })
      .lean();
    return res.json({ products: products.map(toProductJson), threshold });
  } catch (error) {
    return res.status(500).json({ message: "Low stock list could not be loaded" });
  }
});

// Find one product by barcode. The lookup is scoped to this shop, so a
// barcode from another shop is never returned here. A variant barcode
// also finds its product.
router.get("/barcode/:barcode", async (req, res) => {
  try {
    const code = req.params.barcode;
    let product = await Product.findOne({
      ...tenantFilter(req),
      barcode: code,
      isActive: true,
    }).lean();
    if (!product) {
      product = await Product.findOne({
        ...tenantFilter(req),
        isActive: true,
        "variants.barcode": code,
      }).lean();
    }
    if (!product) {
      return res.status(404).json({ message: "This barcode is not in this shop catalog" });
    }
    return res.json({ product: toProductJson(product) });
  } catch (error) {
    return res.status(500).json({ message: "Product could not be loaded" });
  }
});

function cleanVariants(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v) => v && v.label && v.price !== undefined && v.price !== null)
    .map((v) => ({
      barcode: v.barcode ? String(v.barcode).trim() : "",
      label: String(v.label).trim(),
      price: Math.max(0, Number(v.price) || 0),
      stock: Math.max(0, Number(v.stock) || 0),
    }));
}

function cleanAddOns(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((a) => a && a.name && a.price !== undefined && a.price !== null)
    .map((a) => ({ name: String(a.name).trim(), price: Math.max(0, Number(a.price) || 0) }));
}

// Add a product. Owner only. The owner manages items, prices and stock.
router.post("/", requireRole(["owner", "superadmin"]), async (req, res) => {
  try {
    const { addOns, barcode, batchNo, category, cost, expiryDate, name, price, stock, unit, variants } = req.body || {};
    if (!name || !barcode || price === undefined || price === null) {
      return res.status(400).json({ message: "Name, barcode and price are required" });
    }
    if (Number(price) < 0 || (stock !== undefined && Number(stock) < 0)) {
      return res.status(400).json({ message: "Price and stock cannot be negative" });
    }
    const cleanUnit = unit || "piece";
    if (!isValidUnit(cleanUnit, await shopBusinessType(req))) {
      return res.status(400).json({ message: "This unit is not used for this shop type" });
    }
    const existing = await Product.findOne({ ...tenantFilter(req), barcode: String(barcode).trim() });
    if (existing) {
      return res.status(409).json({ message: "This barcode already exists in this shop" });
    }
    const product = await Product.create({
      addOns: cleanAddOns(addOns),
      barcode: String(barcode).trim(),
      batchNo: batchNo || "",
      branchId: req.user.branchId || null,
      category: category || "General",
      cost: Number(cost) || 0,
      expiryDate: expiryDate || null,
      name: String(name).trim(),
      price: Number(price),
      stock: Number(stock) || 0,
      tenantId: req.tenantId,
      unit: cleanUnit,
      variants: cleanVariants(variants),
    });
    return res.status(201).json({ product: toProductJson(product) });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({ message: "This barcode already exists in this shop" });
    }
    return res.status(500).json({ message: "Product could not be created" });
  }
});

// Update a product. Owner only.
router.put("/:id", requireRole(["owner", "superadmin"]), async (req, res) => {
  try {
    const { addOns, barcode, batchNo, category, cost, expiryDate, isActive, name, price, stock, unit, variants } = req.body || {};
    const product = await Product.findOne({ ...tenantFilter(req), _id: req.params.id });
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }
    if (barcode && barcode !== product.barcode) {
      const clash = await Product.findOne({ ...tenantFilter(req), barcode: String(barcode).trim() });
      if (clash) {
        return res.status(409).json({ message: "This barcode already exists in this shop" });
      }
      product.barcode = String(barcode).trim();
    }
    if (name !== undefined) product.name = String(name).trim();
    if (category !== undefined) product.category = category;
    if (unit !== undefined) {
      if (!isValidUnit(unit, await shopBusinessType(req))) {
        return res.status(400).json({ message: "This unit is not used for this shop type" });
      }
      product.unit = unit;
    }
    if (batchNo !== undefined) product.batchNo = batchNo;
    if (expiryDate !== undefined) product.expiryDate = expiryDate || null;
    if (price !== undefined) {
      if (Number(price) < 0) return res.status(400).json({ message: "Price cannot be negative" });
      product.price = Number(price);
    }
    if (cost !== undefined) product.cost = Number(cost) || 0;
    if (stock !== undefined) {
      if (Number(stock) < 0) return res.status(400).json({ message: "Stock cannot be negative" });
      product.stock = Number(stock);
    }
    if (isActive !== undefined) product.isActive = Boolean(isActive);
    if (variants !== undefined) product.variants = cleanVariants(variants);
    if (addOns !== undefined) product.addOns = cleanAddOns(addOns);
    await product.save();
    return res.json({ product: toProductJson(product) });
  } catch (error) {
    return res.status(500).json({ message: "Product could not be updated" });
  }
});

// Remove a product from the sale screen. Owner only. The record is kept
// inactive so past sales still make sense.
router.delete("/:id", requireRole(["owner", "superadmin"]), async (req, res) => {
  try {
    const product = await Product.findOne({ ...tenantFilter(req), _id: req.params.id });
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }
    product.isActive = false;
    await product.save();
    return res.json({ message: "Product removed", product: toProductJson(product) });
  } catch (error) {
    return res.status(500).json({ message: "Product could not be removed" });
  }
});

module.exports = router;
