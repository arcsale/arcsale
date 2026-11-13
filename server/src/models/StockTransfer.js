const mongoose = require("mongoose");

const stockTransferSchema = new mongoose.Schema(
  {
    tenantId: { index: true, ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    fromBranchId: { default: null, ref: "Branch", type: mongoose.Schema.Types.ObjectId },
    toBranchId: { default: null, ref: "Branch", type: mongoose.Schema.Types.ObjectId },
    productId: { ref: "Product", required: true, type: mongoose.Schema.Types.ObjectId },
    productName: { required: true, trim: true, type: String },
    variantLabel: { default: "", trim: true, type: String },
    qty: { min: 0, required: true, type: Number },
    unit: { default: "piece", trim: true, type: String },
    createdBy: { ref: "User", required: true, type: mongoose.Schema.Types.ObjectId },
  },
  { timestamps: true }
);

stockTransferSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model("StockTransfer", stockTransferSchema);
