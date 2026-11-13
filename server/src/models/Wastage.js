const mongoose = require("mongoose");

const wastageSchema = new mongoose.Schema(
  {
    tenantId: { index: true, ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    branchId: { default: null, ref: "Branch", type: mongoose.Schema.Types.ObjectId },
    productId: { ref: "Product", required: true, type: mongoose.Schema.Types.ObjectId },
    productName: { required: true, trim: true, type: String },
    variantLabel: { default: "", trim: true, type: String },
    qty: { min: 0, required: true, type: Number },
    unit: { default: "piece", trim: true, type: String },
    reason: { default: "", trim: true, type: String },
    createdBy: { ref: "User", required: true, type: mongoose.Schema.Types.ObjectId },
  },
  { timestamps: true }
);

wastageSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model("Wastage", wastageSchema);
