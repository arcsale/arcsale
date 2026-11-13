const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { enforceTenant } = require("../middleware/tenant");
const Booking = require("../models/Booking");
const Service = require("../models/Service");

const router = express.Router();

router.use(requireAuth, enforceTenant, requireRole(["owner", "cashier", "superadmin"]));

function tenantFilter(req) {
  const filter = { tenantId: req.tenantId };
  if (req.user.branchId) filter.branchId = req.user.branchId;
  return filter;
}

function toBookingJson(booking) {
  return {
    branchId: booking.branchId,
    createdAt: booking.createdAt,
    customerName: booking.customerName,
    customerPhone: booking.customerPhone,
    date: booking.date,
    durationMinutes: booking.durationMinutes,
    id: booking._id,
    notes: booking.notes,
    price: booking.price,
    serviceId: booking.serviceId,
    serviceName: booking.serviceName,
    staffName: booking.staffName,
    status: booking.status,
    tenantId: booking.tenantId,
    time: booking.time,
  };
}

function toMinutes(time) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(time || ""));
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

// List bookings for this shop only, newest date first.
router.get("/", async (req, res) => {
  try {
    const filter = tenantFilter(req);
    if (req.query.date) filter.date = req.query.date;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.staffName) filter.staffName = req.query.staffName;
    const bookings = await Booking.find(filter).sort({ date: 1, time: 1 }).limit(200).lean();
    return res.json({ bookings: bookings.map(toBookingJson) });
  } catch (error) {
    return res.status(500).json({ message: "Bookings could not be loaded" });
  }
});

// Create a booking. A staff member cannot be booked twice at an
// overlapping time on the same day. Cancelled and no show bookings do
// not block the time.
router.post("/", async (req, res) => {
  try {
    const { customerName, customerPhone, date, notes, serviceId, staffName, time } = req.body || {};
    if (!customerName || !serviceId || !staffName || !date || !time) {
      return res.status(400).json({ message: "Customer, service, staff, date and time are required" });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
      return res.status(400).json({ message: "Date must be in YYYY-MM-DD format" });
    }
    const startMinutes = toMinutes(time);
    if (startMinutes === null) {
      return res.status(400).json({ message: "Time must be in HH:MM format" });
    }
    const service = await Service.findOne({ _id: serviceId, tenantId: req.tenantId, isActive: true });
    if (!service) {
      return res.status(404).json({ message: "Service not found" });
    }
    const endMinutes = startMinutes + service.durationMinutes;

    const existing = await Booking.find({
      date: String(date),
      staffName: String(staffName).trim(),
      status: "confirmed",
      tenantId: req.tenantId,
    }).lean();
    for (const other of existing) {
      const otherStart = toMinutes(other.time);
      const otherEnd = otherStart + other.durationMinutes;
      if (startMinutes < otherEnd && otherStart < endMinutes) {
        return res.status(409).json({
          message: `${other.staffName} is already booked from ${other.time} on ${other.date}`,
        });
      }
    }

    const booking = await Booking.create({
      branchId: req.user.branchId || null,
      customerName: String(customerName).trim(),
      customerPhone: customerPhone || "",
      date: String(date),
      durationMinutes: service.durationMinutes,
      notes: notes || "",
      price: service.price,
      serviceId: service._id,
      serviceName: service.name,
      staffName: String(staffName).trim(),
      status: "confirmed",
      tenantId: req.tenantId,
      time: String(time),
    });
    return res.status(201).json({ booking: toBookingJson(booking) });
  } catch (error) {
    return res.status(500).json({ message: "Booking could not be created" });
  }
});

// Change a booking status: confirm, complete, cancel or no show.
router.put("/:id", requireRole(["owner", "superadmin"]), async (req, res) => {
  try {
    const booking = await Booking.findOne({ ...tenantFilter(req), _id: req.params.id });
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    const { status } = req.body || {};
    if (!["confirmed", "completed", "cancelled", "no-show"].includes(status)) {
      return res.status(400).json({ message: "Status is not valid" });
    }
    booking.status = status;
    await booking.save();
    return res.json({ booking: toBookingJson(booking) });
  } catch (error) {
    return res.status(500).json({ message: "Booking could not be updated" });
  }
});

module.exports = router;
