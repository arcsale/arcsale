const mongoose = require("mongoose");

const variantSchema = new mongoose.Schema(
  {
    label: { required: true, trim: true, type: String },
    price: { min: 0, required: true, type: Number },
    stock: { default: 0, min: 0, type: Number },
    barcode: { default: "", trim: true, type: String },
  },
  { _id: false }
);

const addOnSchema = new mongoose.Schema(
  {
    name: { required: true, trim: true, type: String },
    price: { min: 0, required: true, type: Number },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    tenantId: { index: true, ref: "Tenant", required: true, type: mongoose.Schema.Types.ObjectId },
    branchId: { default: null, ref: "Branch", type: mongoose.Schema.Types.ObjectId },
    name: { required: true, trim: true, type: String },
    barcode: { required: true, trim: true, type: String },
    price: { min: 0, required: true, type: Number },
    cost: { default: 0, min: 0, type: Number },
    stock: { default: 0, min: 0, required: true, type: Number },
    category: { default: "General", trim: true, type: String },
    unit: {
      default: "piece",
      enum: ["piece", "kg", "gram", "liter", "ml", "packet", "box", "dozen", "strip", "bottle", "tube", "serving"],
      trim: true,
      type: String,
    },
    expiryDate: { default: null, type: Date },
    batchNo: { default: "", trim: true, type: String },
    variants: { default: [], type: [variantSchema] },
    addOns: { default: [], type: [addOnSchema] },
    isActive: { default: true, type: Boolean },
  },
  { timestamps: true }
);

productSchema.index({ tenantId: 1, barcode: 1 }, { unique: true });
productSchema.index({ tenantId: 1, category: 1 });
productSchema.index({ tenantId: 1, name: 1 });

module.exports = mongoose.model("Product", productSchema);
