const mongoose = require("mongoose");

// One counter per tenant and branch, so invoice numbers never mix
// across shops or branches. The counter is increased atomically.
const counterSchema = new mongoose.Schema(
  {
    tenantId: { ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    branchId: { default: null, ref: "Branch", type: mongoose.Schema.Types.ObjectId },
    prefix: { required: true, trim: true, type: String },
    seq: { default: 0, type: Number },
  },
  { timestamps: true }
);

counterSchema.index({ tenantId: 1, branchId: 1 }, { unique: true });

module.exports = mongoose.model("Counter", counterSchema);
