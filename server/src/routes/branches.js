const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const Branch = require("../models/Branch");
const BranchStock = require("../models/BranchStock");
const Product = require("../models/Product");
const StockTransfer = require("../models/StockTransfer");
const { cleanQty } = require("../utils/units");

const router = express.Router();

// Branches under a tenant. The super admin manages branches for any
// shop; a shop owner manages branches of their own shop only. A
// cashier fixed to a branch can only read branches of their own shop.
function resolveTenantId(req) {
  if (req.user.role === "superadmin") {
    return req.body.tenantId || req.query.tenantId || null;
  }
  return req.tenantId;
}

function toBranchJson(branch) {
  return {
    address: branch.address,
    city: branch.city,
    createdAt: branch.createdAt,
    id: branch._id,
    invoicePrefix: branch.invoicePrefix,
    isActive: branch.isActive,
    name: branch.name,
    phone: branch.phone,
    tenantId: branch.tenantId,
  };
}

async function branchStockQty(tenantId, branchId, product, variantLabel) {
  if (!branchId) {
    if (variantLabel) {
      const variant = (product.variants || []).find((v) => v.label === variantLabel);
      return variant ? variant.stock : 0;
    }
    return product.stock;
  }
  const record = await BranchStock.findOne({ branchId, productId: product._id, tenantId, variantLabel: variantLabel || "" }).lean();
  return record ? record.stock : 0;
}

async function adjustBranchStock(tenantId, branchId, product, variantLabel, delta) {
  if (!branchId) {
    if (variantLabel) {
      await Product.updateOne(
        { _id: product._id },
        { $inc: { "variants.$[v].stock": delta } },
        { arrayFilters: [{ "v.label": variantLabel }] }
      );
    } else {
      await Product.updateOne({ _id: product._id }, { $inc: { stock: delta } });
    }
    return;
  }
  await BranchStock.findOneAndUpdate(
    { branchId, productId: product._id, tenantId, variantLabel: variantLabel || "" },
    { $inc: { stock: delta } },
    { new: true, upsert: true }
  );
}

// List branches. Super admin may pass tenantId; owners and cashiers
// see only their own shop branches.
router.get("/", requireAuth, enforceTenant, requireRole(["superadmin", "owner", "cashier"]), async (req, res) => {
  try {
    const tenantId = resolveTenantId(req);
    const filter = tenantId ? { tenantId } : {};
    const branches = await Branch.find(filter).sort({ createdAt: 1 }).lean();
    return res.json({ branches: branches.map(toBranchJson) });
  } catch (error) {
    return res.status(500).json({ message: "Branches could not be loaded" });
  }
});

// Create a branch under a tenant. The invoice prefix makes invoice
// numbers per branch, for example LHR-0001 and KHI-0001.
router.post("/", requireAuth, enforceTenant, requireRole(["superadmin", "owner"]), async (req, res) => {
  try {
    const { address, city, invoicePrefix, name, phone, tenantId } = req.body || {};
    if (!name) {
      return res.status(400).json({ message: "Branch name is required" });
    }
    const ownerTenantId = resolveTenantId(req);
    if (!ownerTenantId) {
      return res.status(400).json({ message: "Shop is required" });
    }
    const prefix = invoicePrefix ? String(invoicePrefix).toUpperCase().trim() : "";
    if (prefix) {
      const clash = await Branch.findOne({ invoicePrefix: prefix, tenantId: ownerTenantId });
      if (clash) {
        return res.status(409).json({ message: "This invoice prefix is already used by another branch of this shop" });
      }
    }
    const branch = await Branch.create({
      address: address || "",
      city: city || "",
      invoicePrefix: prefix,
      name: String(name).trim(),
      phone: phone || "",
      tenantId: ownerTenantId,
    });
    return res.status(201).json({ branch: toBranchJson(branch) });
  } catch (error) {
    return res.status(500).json({ message: "Branch could not be created" });
  }
});

// One branch, tenant scoped.
router.get("/:id", requireAuth, enforceTenant, requireRole(["superadmin", "owner", "cashier"]), async (req, res) => {
  try {
    const filter = { _id: req.params.id };
    if (req.user.role !== "superadmin") filter.tenantId = req.tenantId;
    const branch = await Branch.findOne(filter).lean();
    if (!branch) {
      return res.status(404).json({ message: "Branch not found" });
    }
    return res.json({ branch: toBranchJson(branch) });
  } catch (error) {
    return res.status(500).json({ message: "Branch could not be loaded" });
  }
});

// Stock held at one branch, with product names.
router.get("/:id/stock", requireAuth, enforceTenant, requireRole(["superadmin", "owner", "cashier"]), async (req, res) => {
  try {
    const filter = { _id: req.params.id };
    if (req.user.role !== "superadmin") filter.tenantId = req.tenantId;
    const branch = await Branch.findOne(filter).lean();
    if (!branch) {
      return res.status(404).json({ message: "Branch not found" });
    }
    const records = await BranchStock.find({ branchId: branch._id }).populate("productId", "name barcode").lean();
    return res.json({
      branch: toBranchJson(branch),
      stock: records.map((record) => ({
        barcode: record.productId ? record.productId.barcode : "",
        id: record._id,
        name: record.productId ? record.productId.name : "",
        productId: record.productId ? record.productId._id : null,
        stock: record.stock,
        variantLabel: record.variantLabel,
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: "Branch stock could not be loaded" });
  }
});

// Transfer stock between branches, or between the main store and a
// branch. Every transfer is recorded. The main store is passed as an
// empty branch id.
router.post("/transfer", requireAuth, enforceTenant, requireRole(["owner", "superadmin"]), async (req, res) => {
  try {
    const { fromBranchId, productId, qty, toBranchId, variantLabel } = req.body || {};
    if (!productId) {
      return res.status(400).json({ message: "Product is required" });
    }
    if (String(fromBranchId || "") === String(toBranchId || "")) {
      return res.status(400).json({ message: "Source and destination branches must be different" });
    }
    const product = await Product.findOne({ _id: productId, tenantId: req.tenantId, isActive: true });
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }
    const checkedQty = cleanQty(qty, product.unit || "piece");
    if (!checkedQty.ok) {
      return res.status(400).json({ message: checkedQty.error });
    }
    const count = checkedQty.qty;
    const cleanVariant = variantLabel || "";
    if (cleanVariant && !(product.variants || []).some((v) => v.label === cleanVariant)) {
      return res.status(400).json({ message: "This variant does not exist for the product" });
    }
    for (const branchId of [fromBranchId, toBranchId]) {
      if (branchId) {
        const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId });
        if (!branch) {
          return res.status(404).json({ message: "Branch not found" });
        }
      }
    }
    const available = await branchStockQty(req.tenantId, fromBranchId || null, product, cleanVariant);
    if (count > available) {
      return res.status(400).json({ message: `Only ${available} available at the source` });
    }
    await adjustBranchStock(req.tenantId, fromBranchId || null, product, cleanVariant, -count);
    await adjustBranchStock(req.tenantId, toBranchId || null, product, cleanVariant, count);

    const transfer = await StockTransfer.create({
      createdBy: req.user.id,
      fromBranchId: fromBranchId || null,
      productId: product._id,
      productName: product.name,
      qty: count,
      tenantId: req.tenantId,
      toBranchId: toBranchId || null,
      unit: product.unit || "piece",
      variantLabel: cleanVariant,
    });
    return res.status(201).json({
      transfer: {
        createdAt: transfer.createdAt,
        fromBranchId: transfer.fromBranchId,
        id: transfer._id,
        productId: transfer.productId,
        productName: transfer.productName,
        qty: transfer.qty,
        toBranchId: transfer.toBranchId,
        unit: transfer.unit,
        variantLabel: transfer.variantLabel,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: "Stock transfer could not be completed" });
  }
});

// Transfer history for this shop.
router.get("/transfers/list", requireAuth, enforceTenant, requireRole(["superadmin", "owner"]), async (req, res) => {
  try {
    const tenantId = resolveTenantId(req);
    const filter = tenantId ? { tenantId } : {};
    const transfers = await StockTransfer.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({
      transfers: transfers.map((t) => ({
        createdAt: t.createdAt,
        fromBranchId: t.fromBranchId,
        id: t._id,
        productId: t.productId,
        productName: t.productName,
        qty: t.qty,
        toBranchId: t.toBranchId,
        unit: t.unit || "piece",
        variantLabel: t.variantLabel,
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: "Transfers could not be loaded" });
  }
});

module.exports = router;
