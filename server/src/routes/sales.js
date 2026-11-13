const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const Branch = require("../models/Branch");
const Product = require("../models/Product");
const Return = require("../models/Return");
const Sale = require("../models/Sale");
const Tenant = require("../models/Tenant");
const User = require("../models/User");
const { nextInvoiceNo } = require("../utils/invoice");
const { calcTotals, round2 } = require("../utils/money");
const { cleanQty } = require("../utils/units");

const router = express.Router();

router.use(requireAuth, enforceTenant, requireRole(["owner", "cashier", "superadmin"]));

function tenantFilter(req) {
  const filter = { tenantId: req.tenantId };
  if (req.user.branchId) filter.branchId = req.user.branchId;
  return filter;
}

function isExpired(product) {
  if (!product.expiryDate) return false;
  const today = new Date(new Date().toISOString().slice(0, 10));
  return new Date(product.expiryDate) < today;
}

function toSaleJson(sale) {
  return {
    branchId: sale.branchId,
    cashReceived: sale.cashReceived,
    cashierId: sale.cashierId,
    change: sale.change,
    createdAt: sale.createdAt,
    discount: sale.discount,
    discountType: sale.discountType,
    discountValue: sale.discountValue,
    id: sale._id,
    invoiceNo: sale.invoiceNo,
    items: sale.items,
    orderType: sale.orderType,
    paymentMethod: sale.paymentMethod,
    status: sale.status,
    subtotal: sale.subtotal,
    tableNo: sale.tableNo,
    tax: sale.tax,
    tenantId: sale.tenantId,
    total: sale.total,
  };
}

// Sales history for this shop only, newest first.
router.get("/", async (req, res) => {
  try {
    const filter = tenantFilter(req);
    if (req.query.status) filter.status = req.query.status;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
    const sales = await Sale.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    return res.json({ sales: sales.map(toSaleJson) });
  } catch (error) {
    return res.status(500).json({ message: "Sales could not be loaded" });
  }
});

// Find one sale by invoice number. The number belongs to this shop only.
router.get("/:invoiceNo", async (req, res) => {
  try {
    const sale = await Sale.findOne({ ...tenantFilter(req), invoiceNo: req.params.invoiceNo }).lean();
    if (!sale) {
      return res.status(404).json({ message: "Sale not found" });
    }
    return res.json({ sale: toSaleJson(sale) });
  } catch (error) {
    return res.status(500).json({ message: "Sale could not be loaded" });
  }
});

// Create a sale. Stock is checked and reduced for every item. Selling
// more than the available stock is blocked and nothing is reduced.
router.post("/", async (req, res) => {
  try {
    const { branchId, cashReceived, discountType, discountValue, items, orderType, paymentMethod, tableNo } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Sale needs at least one item" });
    }
    if (paymentMethod !== "cash" && paymentMethod !== "card") {
      return res.status(400).json({ message: "Payment method must be cash or card" });
    }
    const cleanDiscountType = discountType === "percent" ? "percent" : "amount";
    const cleanDiscountValue = Math.max(0, Number(discountValue) || 0);

    const tenant = await Tenant.findById(req.tenantId);
    if (!tenant) {
      return res.status(404).json({ message: "Shop not found" });
    }
    // A user fixed to a branch always sells from that branch.
    const saleBranchId = req.user.branchId || branchId || null;

    const saleItems = [];
    for (const item of items) {
      if (!item.productId) {
        return res.status(400).json({ message: "Each item needs a product" });
      }
      const product = await Product.findOne({ tenantId: req.tenantId, _id: item.productId, isActive: true });
      if (!product) {
        return res.status(404).json({ message: "A product in this sale was not found" });
      }
      // The quantity rule follows the product unit: kg, gram, liter
      // and ml allow fractions, every other unit needs a whole number.
      const checkedQty = cleanQty(item.qty, product.unit || "piece");
      if (!checkedQty.ok) {
        return res.status(400).json({ message: checkedQty.error });
      }
      const qty = checkedQty.qty;
      if (isExpired(product)) {
        return res.status(400).json({ message: `${product.name} is expired and cannot be sold` });
      }
      const variantLabel = item.variantLabel || "";
      let unitPrice = product.price;
      if (variantLabel) {
        const variant = (product.variants || []).find((v) => v.label === variantLabel);
        if (!variant) {
          return res.status(400).json({ message: `Variant ${variantLabel} does not exist for ${product.name}` });
        }
        unitPrice = variant.price;
      }
      const chosenAddOns = [];
      for (const addOn of item.addOns || []) {
        const found = (product.addOns || []).find((a) => a.name === addOn.name);
        if (!found) {
          return res.status(400).json({ message: `Add on ${addOn.name} does not exist for ${product.name}` });
        }
        chosenAddOns.push({ name: found.name, price: found.price });
        unitPrice = round2(unitPrice + found.price);
      }
      saleItems.push({
        addOns: chosenAddOns,
        name: product.name,
        price: unitPrice,
        productId: product._id,
        qty,
        unit: product.unit || "piece",
        variantLabel,
      });
    }

    const totals = calcTotals(saleItems, cleanDiscountType, cleanDiscountValue, tenant.taxRate);

    let received = 0;
    if (paymentMethod === "cash") {
      received = round2(Number(cashReceived) || 0);
      if (received < totals.total) {
        return res.status(400).json({ message: "Cash received is less than the total" });
      }
    } else {
      received = totals.total;
    }
    const change = round2(received - totals.total);

    // Reduce stock one item at a time, only when enough stock remains.
    // Variant stock is reduced for a variant sale, plain stock otherwise.
    // If any item runs short, restore what was already reduced.
    const reduced = [];
    for (const item of saleItems) {
      let updated = null;
      if (item.variantLabel) {
        updated = await Product.findOneAndUpdate(
          { tenantId: req.tenantId, _id: item.productId },
          { $inc: { "variants.$[v].stock": -item.qty } },
          { arrayFilters: [{ "v.label": item.variantLabel, "v.stock": { $gte: item.qty } }], new: true }
        );
      } else {
        updated = await Product.findOneAndUpdate(
          { tenantId: req.tenantId, _id: item.productId, stock: { $gte: item.qty } },
          { $inc: { stock: -item.qty } },
          { new: true }
        );
      }
      if (!updated) {
        for (const done of reduced) {
          if (done.variantLabel) {
            await Product.updateOne(
              { _id: done.productId },
              { $inc: { "variants.$[v].stock": done.qty } },
              { arrayFilters: [{ "v.label": done.variantLabel }] }
            );
          } else {
            await Product.updateOne({ _id: done.productId }, { $inc: { stock: done.qty } });
          }
        }
        return res.status(400).json({ message: `Not enough stock for ${item.name}` });
      }
      reduced.push(item);
    }

    const invoiceNo = await nextInvoiceNo(tenant, saleBranchId);
    const sale = await Sale.create({
      branchId: saleBranchId,
      cashReceived: received,
      cashierId: req.user.id,
      change,
      discount: totals.discount,
      discountType: cleanDiscountType,
      discountValue: cleanDiscountValue,
      invoiceNo,
      items: saleItems,
      orderType: orderType || "",
      paymentMethod,
      status: "completed",
      subtotal: totals.subtotal,
      tableNo: tableNo || "",
      tax: totals.tax,
      tenantId: req.tenantId,
      total: totals.total,
    });

    const cashier = await User.findById(req.user.id).select("name").lean();
    let branchName = "";
    if (saleBranchId) {
      const branch = await Branch.findById(saleBranchId).select("name").lean();
      if (branch) branchName = branch.name;
    }

    return res.status(201).json({
      sale: { ...toSaleJson(sale), branchName, cashierName: cashier ? cashier.name : "" },
      tenant: { address: tenant.address, footer: tenant.footer || "", logo: tenant.logo, name: tenant.name, phone: tenant.phone },
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(500).json({ message: "Sale could not be saved, please try again" });
    }
    return res.status(500).json({ message: "Sale could not be completed" });
  }
});

// Void a sale. Owner only. Stock is restored for every item, less any
// quantity already returned on that sale.
router.post("/:id/void", requireRole(["owner", "superadmin"]), async (req, res) => {
  try {
    const sale = await Sale.findOne({ tenantId: req.tenantId, _id: req.params.id });
    if (!sale) {
      return res.status(404).json({ message: "Sale not found" });
    }
    if (sale.status === "voided") {
      return res.status(400).json({ message: "This sale is already voided" });
    }
    const returns = await Return.find({ tenantId: req.tenantId, saleId: sale._id }).lean();
    const returnedQty = new Map();
    for (const ret of returns) {
      for (const item of ret.items) {
        const key = `${String(item.productId)}|${item.variantLabel || ""}`;
        returnedQty.set(key, (returnedQty.get(key) || 0) + item.qty);
      }
    }
    for (const item of sale.items) {
      const key = `${String(item.productId)}|${item.variantLabel || ""}`;
      const restore = item.qty - (returnedQty.get(key) || 0);
      if (restore <= 0) continue;
      if (item.variantLabel) {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { "variants.$[v].stock": restore } },
          { arrayFilters: [{ "v.label": item.variantLabel }] }
        );
      } else {
        await Product.updateOne({ _id: item.productId }, { $inc: { stock: restore } });
      }
    }
    sale.status = "voided";
    await sale.save();
    return res.json({ sale: toSaleJson(sale) });
  } catch (error) {
    return res.status(500).json({ message: "Sale could not be voided" });
  }
});

module.exports = router;
