const mongoose = require("mongoose");

const heldItemSchema = new mongoose.Schema(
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

const heldOrderSchema = new mongoose.Schema(
  {
    tenantId: { index: true, ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    branchId: { default: null, ref: "Branch", type: mongoose.Schema.Types.ObjectId },
    cashierId: { ref: "User", required: true, type: mongoose.Schema.Types.ObjectId },
    items: { required: true, type: [heldItemSchema] },
    discountType: { default: "amount", enum: ["amount", "percent"], type: String },
    discountValue: { default: 0, type: Number },
    note: { default: "", trim: true, type: String },
  },
  { timestamps: true }
);

heldOrderSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model("HeldOrder", heldOrderSchema);
