const mongoose = require("mongoose");

// Stock held at one branch for one product. The shared catalog lives on
// Product; this record tracks how much of it sits at each branch. The
// main store is represented by Product stock itself, not by a record here.
const branchStockSchema = new mongoose.Schema(
  {
    tenantId: { index: true, ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    branchId: { ref: "Branch", required: true, type: mongoose.Schema.Types.ObjectId },
    productId: { ref: "Product", required: true, type: mongoose.Schema.Types.ObjectId },
    variantLabel: { default: "", trim: true, type: String },
    stock: { default: 0, min: 0, type: Number },
  },
  { timestamps: true }
);

branchStockSchema.index({ tenantId: 1, branchId: 1, productId: 1, variantLabel: 1 }, { unique: true });

module.exports = mongoose.model("BranchStock", branchStockSchema);
