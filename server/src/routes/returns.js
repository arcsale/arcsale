const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const Product = require("../models/Product");
const Return = require("../models/Return");
const Sale = require("../models/Sale");
const { round2 } = require("../utils/money");
const { cleanQty } = require("../utils/units");

const router = express.Router();

router.use(requireAuth, enforceTenant, requireRole(["owner", "cashier", "superadmin"]));

function tenantFilter(req) {
  const filter = { tenantId: req.tenantId };
  if (req.user.branchId) filter.branchId = req.user.branchId;
  return filter;
}

function toReturnJson(ret) {
  return {
    branchId: ret.branchId,
    createdAt: ret.createdAt,
    createdBy: ret.createdBy,
    id: ret._id,
    invoiceNo: ret.invoiceNo,
    items: ret.items,
    reason: ret.reason,
    refundAmount: ret.refundAmount,
    saleId: ret.saleId,
    tenantId: ret.tenantId,
  };
}

// How much of each sale item has already been returned, keyed by
// product id plus variant label.
async function returnedQtyByItem(tenantId, saleId) {
  const returns = await Return.find({ tenantId, saleId }).lean();
  const map = new Map();
  for (const ret of returns) {
    for (const item of ret.items) {
      const key = `${String(item.productId)}|${item.variantLabel || ""}`;
      // Rounded so fractional returns, for example 0.5 kg, never
      // drift by a float artefact.
      map.set(key, round2((map.get(key) || 0) + item.qty));
    }
  }
  return map;
}

// The refund for one returned line comes from the amount actually paid
// for that line: its share of the sale discount and tax is taken off
// proportionally, so a discounted sale refunds the discounted price.
function lineRefund(sale, lineSubtotal) {
  if (sale.subtotal <= 0) return 0;
  const discountShare = round2((sale.discount * lineSubtotal) / sale.subtotal);
  const taxable = round2(lineSubtotal - discountShare);
  const taxableTotal = round2(sale.subtotal - sale.discount);
  const taxShare = taxableTotal > 0 ? round2((sale.tax * taxable) / taxableTotal) : 0;
  return round2(taxable + taxShare);
}

// List returns for this shop only, newest first.
router.get("/", async (req, res) => {
  try {
    const filter = tenantFilter(req);
    if (req.query.branchId && !req.user.branchId) filter.branchId = req.query.branchId;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
    const returns = await Return.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    return res.json({ returns: returns.map(toReturnJson) });
  } catch (error) {
    return res.status(500).json({ message: "Returns could not be loaded" });
  }
});

// Create a return. The sale is found by invoice number inside this shop
// only, so an invoice from another shop is never found here. Stock is
// restored for every returned item and the sale status moves to
// partially returned, or returned when nothing is left to return.
router.post("/", async (req, res) => {
  try {
    const { invoiceNo, items, reason } = req.body || {};
    if (!invoiceNo || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Invoice number and at least one item are required" });
    }
    const sale = await Sale.findOne({ tenantId: req.tenantId, invoiceNo: String(invoiceNo).trim() });
    if (!sale) {
      return res.status(404).json({ message: "Sale not found for this invoice number" });
    }
    if (sale.status === "voided") {
      return res.status(400).json({ message: "A voided sale cannot be returned" });
    }
    if (sale.status === "returned") {
      return res.status(400).json({ message: "This sale has already been fully returned" });
    }

    const alreadyReturned = await returnedQtyByItem(req.tenantId, sale._id);
    const returnItems = [];
    let refundAmount = 0;

    for (const item of items) {
      if (!item.productId) {
        return res.status(400).json({ message: "Each returned item needs a product" });
      }
      const variantLabel = item.variantLabel || "";
      const saleItem = sale.items.find(
        (s) => String(s.productId) === String(item.productId) && (s.variantLabel || "") === variantLabel
      );
      if (!saleItem) {
        return res.status(400).json({ message: "A returned item was not part of this sale" });
      }
      // The quantity rule follows the unit the item was sold in, so
      // 0.5 kg can be returned but 1.5 piece cannot.
      const checkedQty = cleanQty(item.qty, saleItem.unit || "piece");
      if (!checkedQty.ok) {
        return res.status(400).json({ message: checkedQty.error });
      }
      const qty = checkedQty.qty;
      const key = `${String(item.productId)}|${variantLabel}`;
      const remaining = round2(saleItem.qty - (alreadyReturned.get(key) || 0));
      if (qty > remaining) {
        return res.status(400).json({
          message: `Only ${remaining} of ${saleItem.name} can still be returned`,
        });
      }
      const lineSubtotal = round2(saleItem.price * qty);
      const refund = lineRefund(sale, lineSubtotal);
      refundAmount = round2(refundAmount + refund);
      returnItems.push({
        name: saleItem.name,
        price: saleItem.price,
        productId: saleItem.productId,
        qty,
        refund,
        unit: saleItem.unit || "piece",
        variantLabel,
      });
    }

    // Restore stock for every returned item, variant stock where the
    // sale used a variant.
    for (const item of returnItems) {
      if (item.variantLabel) {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { "variants.$[v].stock": item.qty } },
          { arrayFilters: [{ "v.label": item.variantLabel }] }
        );
      } else {
        await Product.updateOne({ _id: item.productId }, { $inc: { stock: item.qty } });
      }
    }

    const ret = await Return.create({
      branchId: sale.branchId || null,
      createdBy: req.user.id,
      invoiceNo: sale.invoiceNo,
      items: returnItems,
      reason: reason || "",
      refundAmount,
      saleId: sale._id,
      tenantId: req.tenantId,
    });

    const afterReturned = await returnedQtyByItem(req.tenantId, sale._id);
    const fullyReturned = sale.items.every((s) => {
      const key = `${String(s.productId)}|${s.variantLabel || ""}`;
      return round2(afterReturned.get(key) || 0) >= round2(s.qty);
    });
    sale.status = fullyReturned ? "returned" : "partially-returned";
    await sale.save();

    return res.status(201).json({ return: toReturnJson(ret), saleStatus: sale.status });
  } catch (error) {
    return res.status(500).json({ message: "Return could not be completed" });
  }
});

module.exports = router;
