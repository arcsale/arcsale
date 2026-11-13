const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const Branch = require("../models/Branch");
const Product = require("../models/Product");
const Return = require("../models/Return");
const Sale = require("../models/Sale");
const { round2 } = require("../utils/money");

const router = express.Router();

router.use(requireAuth, enforceTenant, requireRole(["owner", "cashier", "superadmin"]));

function tenantFilter(req) {
  const filter = { tenantId: req.tenantId };
  if (req.user.branchId) filter.branchId = req.user.branchId;
  return filter;
}

function dayRange(dateStr) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ""))
    ? String(dateStr)
    : new Date().toISOString().slice(0, 10);
  const start = new Date(`${day}T00:00:00.000Z`);
  const end = new Date(`${day}T23:59:59.999Z`);
  return { day, end, start };
}

function rangeFromQuery(req) {
  const end = req.query.dateTo ? new Date(`${req.query.dateTo}T23:59:59.999Z`) : new Date();
  const start = req.query.dateFrom
    ? new Date(`${req.query.dateFrom}T00:00:00.000Z`)
    : new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);
  return { end, start };
}

// Daily report: sales total, items sold, returns, net, and a per branch
// breakdown when no single branch is requested.
router.get("/daily", async (req, res) => {
  try {
    const { day, end, start } = dayRange(req.query.date);
    const filter = tenantFilter(req);
    if (req.query.branchId && !req.user.branchId) filter.branchId = req.query.branchId;

    const sales = await Sale.find({
      ...filter,
      createdAt: { $gte: start, $lte: end },
      status: { $ne: "voided" },
    }).lean();
    const returns = await Return.find({
      ...filter,
      createdAt: { $gte: start, $lte: end },
    }).lean();

    const salesTotal = round2(sales.reduce((sum, s) => sum + s.total, 0));
    const itemsSold = sales.reduce((sum, s) => sum + s.items.reduce((n, i) => n + i.qty, 0), 0);
    const returnsTotal = round2(returns.reduce((sum, r) => sum + r.refundAmount, 0));
    const net = round2(salesTotal - returnsTotal);

    const branchNames = {};
    const branches = await Branch.find({ tenantId: req.tenantId }).lean();
    for (const branch of branches) branchNames[String(branch._id)] = branch.name;

    const perBranchMap = new Map();
    function branchEntry(branchId) {
      const key = branchId ? String(branchId) : "main";
      if (!perBranchMap.has(key)) {
        perBranchMap.set(key, {
          branchId: branchId || null,
          branchName: branchId ? branchNames[String(branchId)] || "Branch" : "Main store",
          itemsSold: 0,
          net: 0,
          returnsTotal: 0,
          salesCount: 0,
          salesTotal: 0,
        });
      }
      return perBranchMap.get(key);
    }
    for (const sale of sales) {
      const entry = branchEntry(sale.branchId);
      entry.salesTotal = round2(entry.salesTotal + sale.total);
      entry.salesCount += 1;
      entry.itemsSold += sale.items.reduce((n, i) => n + i.qty, 0);
    }
    for (const ret of returns) {
      const entry = branchEntry(ret.branchId);
      entry.returnsTotal = round2(entry.returnsTotal + ret.refundAmount);
    }
    const perBranch = [...perBranchMap.values()].map((entry) => ({
      ...entry,
      net: round2(entry.salesTotal - entry.returnsTotal),
    }));

    return res.json({
      date: day,
      itemsSold,
      net,
      perBranch,
      returnsCount: returns.length,
      returnsTotal,
      salesCount: sales.length,
      salesTotal,
    });
  } catch (error) {
    return res.status(500).json({ message: "Daily report could not be loaded" });
  }
});

// Low stock report for this shop, including size and weight variants
// that have run low.
router.get("/low-stock", async (req, res) => {
  try {
    const threshold = Math.max(0, Number(req.query.threshold) || 10);
    const products = await Product.find({ tenantId: req.tenantId, isActive: true }).sort({ stock: 1 }).lean();
    const low = [];
    for (const product of products) {
      const expired = Boolean(product.expiryDate) && new Date(product.expiryDate) < new Date(new Date().toISOString().slice(0, 10));
      if (product.variants && product.variants.length > 0) {
        for (const variant of product.variants) {
          if (variant.stock <= threshold) {
            low.push({
              barcode: variant.barcode || product.barcode,
              category: product.category,
              expired,
              id: product._id,
              name: `${product.name} ${variant.label}`,
              stock: variant.stock,
              variantLabel: variant.label,
            });
          }
        }
      } else if (product.stock <= threshold) {
        low.push({
          barcode: product.barcode,
          category: product.category,
          expired,
          id: product._id,
          name: product.name,
          stock: product.stock,
          variantLabel: "",
        });
      }
    }
    return res.json({ products: low, threshold });
  } catch (error) {
    return res.status(500).json({ message: "Low stock report could not be loaded" });
  }
});

// Product wise sales for a date range: quantity sold and revenue per
// product and variant, with returned quantities taken off.
router.get("/product-wise", async (req, res) => {
  try {
    const { end, start } = rangeFromQuery(req);
    const filter = tenantFilter(req);
    if (req.query.branchId && !req.user.branchId) filter.branchId = req.query.branchId;

    const sales = await Sale.find({
      ...filter,
      createdAt: { $gte: start, $lte: end },
      status: { $ne: "voided" },
    }).lean();
    const returns = await Return.find({
      ...filter,
      createdAt: { $gte: start, $lte: end },
    }).lean();

    const map = new Map();
    for (const sale of sales) {
      for (const item of sale.items) {
        const key = `${String(item.productId)}|${item.variantLabel || ""}`;
        const entry = map.get(key) || {
          name: item.name,
          productId: item.productId,
          qtySold: 0,
          revenue: 0,
          returnedQty: 0,
          unit: item.unit || "piece",
          variantLabel: item.variantLabel || "",
        };
        entry.qtySold += item.qty;
        entry.revenue = round2(entry.revenue + item.price * item.qty);
        map.set(key, entry);
      }
    }
    for (const ret of returns) {
      for (const item of ret.items) {
        const key = `${String(item.productId)}|${item.variantLabel || ""}`;
        const entry = map.get(key);
        if (entry) {
          entry.returnedQty += item.qty;
          entry.revenue = round2(entry.revenue - item.refund);
        }
      }
    }
    const products = [...map.values()]
      .map((entry) => ({ ...entry, netQty: entry.qtySold - entry.returnedQty }))
      .sort((a, b) => b.qtySold - a.qtySold);
    return res.json({
      dateFrom: start.toISOString().slice(0, 10),
      dateTo: end.toISOString().slice(0, 10),
      products,
    });
  } catch (error) {
    return res.status(500).json({ message: "Product wise report could not be loaded" });
  }
});

// Kitchen view for fast food: today open sales with order type and
// table number, newest first.
router.get("/kitchen", async (req, res) => {
  try {
    const { end, start } = dayRange(req.query.date);
    const sales = await Sale.find({
      ...tenantFilter(req),
      createdAt: { $gte: start, $lte: end },
      status: { $ne: "voided" },
    })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({
      orders: sales.map((sale) => ({
        createdAt: sale.createdAt,
        id: sale._id,
        invoiceNo: sale.invoiceNo,
        items: sale.items,
        orderType: sale.orderType,
        status: sale.status,
        tableNo: sale.tableNo,
        total: sale.total,
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: "Kitchen orders could not be loaded" });
  }
});

module.exports = router;
