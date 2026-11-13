const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const HeldOrder = require("../models/HeldOrder");
const Product = require("../models/Product");

const router = express.Router();

router.use(requireAuth, enforceTenant, requireRole(["owner", "cashier", "superadmin"]));

function tenantFilter(req) {
  return { tenantId: req.tenantId };
}

function toHeldJson(order) {
  return {
    cashierId: order.cashierId,
    createdAt: order.createdAt,
    discountType: order.discountType,
    discountValue: order.discountValue,
    id: order._id,
    items: order.items,
    note: order.note,
    tenantId: order.tenantId,
  };
}

// Held orders for this shop only, newest first.
router.get("/", async (req, res) => {
  try {
    const orders = await HeldOrder.find(tenantFilter(req)).sort({ createdAt: -1 }).lean();
    return res.json({ heldOrders: orders.map(toHeldJson) });
  } catch (error) {
    return res.status(500).json({ message: "Held orders could not be loaded" });
  }
});

// Hold the current cart so the cashier can serve another customer.
router.post("/", async (req, res) => {
  try {
    const { discountType, discountValue, items, note } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Held order needs at least one item" });
    }
    const heldItems = [];
    for (const item of items) {
      const qty = Number(item.qty);
      if (!item.productId || !Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({ message: "Each item needs a product and a quantity of at least 1" });
      }
      const product = await Product.findOne({ ...tenantFilter(req), _id: item.productId, isActive: true });
      if (!product) {
        return res.status(404).json({ message: "A product in this order was not found" });
      }
      heldItems.push({ name: product.name, price: product.price, productId: product._id, qty });
    }
    const order = await HeldOrder.create({
      branchId: req.user.branchId || null,
      cashierId: req.user.id,
      discountType: discountType === "percent" ? "percent" : "amount",
      discountValue: Math.max(0, Number(discountValue) || 0),
      items: heldItems,
      note: note || "",
      tenantId: req.tenantId,
    });
    return res.status(201).json({ heldOrder: toHeldJson(order) });
  } catch (error) {
    return res.status(500).json({ message: "Order could not be held" });
  }
});

// Remove a held order, after it is resumed or no longer needed.
router.delete("/:id", async (req, res) => {
  try {
    const order = await HeldOrder.findOneAndDelete({ ...tenantFilter(req), _id: req.params.id });
    if (!order) {
      return res.status(404).json({ message: "Held order not found" });
    }
    return res.json({ message: "Held order removed" });
  } catch (error) {
    return res.status(500).json({ message: "Held order could not be removed" });
  }
});

module.exports = router;
