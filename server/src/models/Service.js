const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    tenantId: { index: true, ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    name: { required: true, trim: true, type: String },
    price: { min: 0, required: true, type: Number },
    durationMinutes: { min: 5, required: true, type: Number },
    category: { default: "General", trim: true, type: String },
    isActive: { default: true, type: Boolean },
  },
  { timestamps: true }
);

serviceSchema.index({ tenantId: 1, name: 1 });

module.exports = mongoose.model("Service", serviceSchema);
