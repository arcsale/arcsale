const mongoose = require("mongoose");

const returnItemSchema = new mongoose.Schema(
  {
    productId: { ref: "Product", required: true, type: mongoose.Schema.Types.ObjectId },
    name: { required: true, type: String },
    price: { required: true, type: Number },
    qty: { min: 0, required: true, type: Number },
    unit: { default: "piece", trim: true, type: String },
    variantLabel: { default: "", trim: true, type: String },
    refund: { min: 0, required: true, type: Number },
  },
  { _id: false }
);

const returnSchema = new mongoose.Schema(
  {
    tenantId: { index: true, ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    branchId: { default: null, ref: "Branch", type: mongoose.Schema.Types.ObjectId },
    saleId: { ref: "Sale", required: true, type: mongoose.Schema.Types.ObjectId },
    invoiceNo: { required: true, trim: true, type: String },
    items: { required: true, type: [returnItemSchema] },
    refundAmount: { min: 0, required: true, type: Number },
    reason: { default: "", trim: true, type: String },
    createdBy: { ref: "User", required: true, type: mongoose.Schema.Types.ObjectId },
  },
  { timestamps: true }
);

returnSchema.index({ tenantId: 1, createdAt: -1 });
returnSchema.index({ tenantId: 1, invoiceNo: 1 });

module.exports = mongoose.model("Return", returnSchema);
