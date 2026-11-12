const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    tenantId: { index: true, ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    branchId: { default: null, ref: "Branch", type: mongoose.Schema.Types.ObjectId },
    serviceId: { ref: "Service", required: true, type: mongoose.Schema.Types.ObjectId },
    serviceName: { required: true, trim: true, type: String },
    customerName: { required: true, trim: true, type: String },
    customerPhone: { default: "", trim: true, type: String },
    staffName: { required: true, trim: true, type: String },
    date: { required: true, trim: true, type: String },
    time: { required: true, trim: true, type: String },
    durationMinutes: { min: 5, required: true, type: Number },
    price: { min: 0, required: true, type: Number },
    status: {
      default: "confirmed",
      enum: ["confirmed", "completed", "cancelled", "no-show"],
      type: String,
    },
    notes: { default: "", trim: true, type: String },
  },
  { timestamps: true }
);

bookingSchema.index({ tenantId: 1, staffName: 1, date: 1 });

module.exports = mongoose.model("Booking", bookingSchema);
