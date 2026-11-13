const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const Product = require("../models/Product");
const Wastage = require("../models/Wastage");
const { cleanQty } = require("../utils/units");

const router = express.Router();

router.use(requireAuth, enforceTenant, requireRole(["owner", "cashier", "superadmin"]));

function tenantFilter(req) {
  const filter = { tenantId: req.tenantId };
  if (req.user.branchId) filter.branchId = req.user.branchId;
  return filter;
}

// List wastage records for this shop only, newest first.
router.get("/", async (req, res) => {
  try {
    const records = await Wastage.find(tenantFilter(req)).sort({ createdAt: -1 }).limit(200).lean();
    return res.json({
      wastage: records.map((record) => ({
        branchId: record.branchId,
        createdAt: record.createdAt,
        id: record._id,
        productId: record.productId,
        productName: record.productName,
        qty: record.qty,
        reason: record.reason,
        unit: record.unit || "piece",
        variantLabel: record.variantLabel,
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: "Wastage could not be loaded" });
  }
});

// Record wastage, for example expired or damaged fresh items. The
// quantity is taken out of stock at once.
router.post("/", requireRole(["owner", "superadmin"]), async (req, res) => {
  try {
    const { productId, qty, reason, variantLabel } = req.body || {};
    if (!productId) {
      return res.status(400).json({ message: "Product is required" });
    }
    const product = await Product.findOne({ ...tenantFilter(req), _id: productId, isActive: true });
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }
    const checkedQty = cleanQty(qty, product.unit || "piece");
    if (!checkedQty.ok) {
      return res.status(400).json({ message: checkedQty.error });
    }
    const count = checkedQty.qty;
    const cleanVariant = variantLabel || "";
    if (cleanVariant) {
      const variant = (product.variants || []).find((v) => v.label === cleanVariant);
      if (!variant) {
        return res.status(400).json({ message: "This variant does not exist for the product" });
      }
      if (count > variant.stock) {
        return res.status(400).json({ message: `Only ${variant.stock} available in this variant` });
      }
      await Product.updateOne(
        { _id: product._id },
        { $inc: { "variants.$[v].stock": -count } },
        { arrayFilters: [{ "v.label": cleanVariant }] }
      );
    } else {
      if (count > product.stock) {
        return res.status(400).json({ message: `Only ${product.stock} available` });
      }
      await Product.updateOne({ _id: product._id }, { $inc: { stock: -count } });
    }
    const record = await Wastage.create({
      branchId: req.user.branchId || null,
      createdBy: req.user.id,
      productId: product._id,
      productName: product.name,
      qty: count,
      reason: reason || "",
      tenantId: req.tenantId,
      unit: product.unit || "piece",
      variantLabel: cleanVariant,
    });
    return res.status(201).json({
      wastage: {
        branchId: record.branchId,
        createdAt: record.createdAt,
        id: record._id,
        productId: record.productId,
        productName: record.productName,
        qty: record.qty,
        reason: record.reason,
        unit: record.unit,
        variantLabel: record.variantLabel,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: "Wastage could not be recorded" });
  }
});

module.exports = router;
