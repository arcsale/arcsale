const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const HeldOrder = require("../models/HeldOrder");
const Product = require("../models/Product");
const { cleanQty } = require("../utils/units");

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
      if (!item.productId) {
        return res.status(400).json({ message: "Each item needs a product" });
      }
      const product = await Product.findOne({ ...tenantFilter(req), _id: item.productId, isActive: true });
      if (!product) {
        return res.status(404).json({ message: "A product in this order was not found" });
      }
      const checkedQty = cleanQty(item.qty, product.unit || "piece");
      if (!checkedQty.ok) {
        return res.status(400).json({ message: checkedQty.error });
      }
      const variantLabel = item.variantLabel || "";
      if (variantLabel && !(product.variants || []).some((v) => v.label === variantLabel)) {
        return res.status(400).json({ message: `Variant ${variantLabel} does not exist for ${product.name}` });
      }
      const chosenAddOns = [];
      for (const addOn of item.addOns || []) {
        const found = (product.addOns || []).find((a) => a.name === addOn.name);
        if (!found) {
          return res.status(400).json({ message: `Add on ${addOn.name} does not exist for ${product.name}` });
        }
        chosenAddOns.push({ name: found.name, price: found.price });
      }
      // Unit, variant and add ons are kept so resuming the order
      // restores the cart exactly as it was held.
      heldItems.push({
        addOns: chosenAddOns,
        name: product.name,
        price: product.price,
        productId: product._id,
        qty: checkedQty.qty,
        unit: product.unit || "piece",
        variantLabel,
      });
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
