const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const Service = require("../models/Service");

const router = express.Router();

router.use(requireAuth, enforceTenant, requireRole(["owner", "cashier", "superadmin"]));

function tenantFilter(req) {
  return { tenantId: req.tenantId };
}

function toServiceJson(service) {
  return {
    category: service.category,
    createdAt: service.createdAt,
    durationMinutes: service.durationMinutes,
    id: service._id,
    isActive: service.isActive,
    name: service.name,
    price: service.price,
    tenantId: service.tenantId,
  };
}

// List services of this shop only.
router.get("/", async (req, res) => {
  try {
    const services = await Service.find({ ...tenantFilter(req), isActive: true }).sort({ category: 1, name: 1 }).lean();
    return res.json({ services: services.map(toServiceJson) });
  } catch (error) {
    return res.status(500).json({ message: "Services could not be loaded" });
  }
});

// Add a service. Owner only. Price and duration in minutes are required.
router.post("/", requireRole(["owner", "superadmin"]), async (req, res) => {
  try {
    const { category, durationMinutes, name, price } = req.body || {};
    if (!name || price === undefined || price === null || !durationMinutes) {
      return res.status(400).json({ message: "Name, price and duration are required" });
    }
    if (Number(price) < 0 || Number(durationMinutes) < 5) {
      return res.status(400).json({ message: "Price cannot be negative and duration must be at least 5 minutes" });
    }
    const service = await Service.create({
      category: category || "General",
      durationMinutes: Number(durationMinutes),
      name: String(name).trim(),
      price: Number(price),
      tenantId: req.tenantId,
    });
    return res.status(201).json({ service: toServiceJson(service) });
  } catch (error) {
    return res.status(500).json({ message: "Service could not be created" });
  }
});

// Update a service. Owner only.
router.put("/:id", requireRole(["owner", "superadmin"]), async (req, res) => {
  try {
    const service = await Service.findOne({ ...tenantFilter(req), _id: req.params.id });
    if (!service) {
      return res.status(404).json({ message: "Service not found" });
    }
    const { category, durationMinutes, isActive, name, price } = req.body || {};
    if (name !== undefined) service.name = String(name).trim();
    if (category !== undefined) service.category = category;
    if (price !== undefined) {
      if (Number(price) < 0) return res.status(400).json({ message: "Price cannot be negative" });
      service.price = Number(price);
    }
    if (durationMinutes !== undefined) {
      if (Number(durationMinutes) < 5) return res.status(400).json({ message: "Duration must be at least 5 minutes" });
      service.durationMinutes = Number(durationMinutes);
    }
    if (isActive !== undefined) service.isActive = Boolean(isActive);
    await service.save();
    return res.json({ service: toServiceJson(service) });
  } catch (error) {
    return res.status(500).json({ message: "Service could not be updated" });
  }
});

module.exports = router;
