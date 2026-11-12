const mongoose = require("mongoose");

const branchSchema = new mongoose.Schema(
  {
    tenantId: { index: true, ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    name: { required: true, trim: true, type: String },
    city: { default: "", trim: true, type: String },
    address: { default: "", trim: true, type: String },
    phone: { default: "", trim: true, type: String },
    invoicePrefix: { default: "", trim: true, type: String },
    isActive: { default: true, type: Boolean },
  },
  { timestamps: true }
);

branchSchema.index({ tenantId: 1 });

module.exports = mongoose.model("Branch", branchSchema);
