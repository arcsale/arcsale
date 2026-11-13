const mongoose = require("mongoose");

const saleItemSchema = new mongoose.Schema(
  {
    productId: { ref: "Product", required: true, type: mongoose.Schema.Types.ObjectId },
    name: { required: true, type: String },
    price: { required: true, type: Number },
    qty: { min: 0, required: true, type: Number },
    unit: { default: "piece", trim: true, type: String },
    variantLabel: { default: "", trim: true, type: String },
    addOns: {
      default: [],
      type: [{ name: { required: true, type: String }, price: { required: true, type: Number } }],
    },
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema(
  {
    tenantId: { index: true, ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    branchId: { default: null, ref: "Branch", type: mongoose.Schema.Types.ObjectId },
    invoiceNo: { required: true, trim: true, type: String },
    items: { required: true, type: [saleItemSchema] },
    subtotal: { required: true, type: Number },
    discount: { default: 0, type: Number },
    discountType: { default: "amount", enum: ["amount", "percent"], type: String },
    discountValue: { default: 0, type: Number },
    tax: { default: 0, type: Number },
    total: { required: true, type: Number },
    paymentMethod: { enum: ["cash", "card"], required: true, type: String },
    cashReceived: { default: 0, type: Number },
    change: { default: 0, type: Number },
    cashierId: { ref: "User", required: true, type: mongoose.Schema.Types.ObjectId },
    orderType: { default: "", trim: true, type: String },
    tableNo: { default: "", trim: true, type: String },
    status: {
      default: "completed",
      enum: ["completed", "voided", "partially-returned", "returned"],
      type: String,
    },
  },
  { timestamps: true }
);

saleSchema.index({ tenantId: 1, branchId: 1, invoiceNo: 1 }, { unique: true });
saleSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model("Sale", saleSchema);
