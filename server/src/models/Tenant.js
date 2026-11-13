const mongoose = require("mongoose");

const tenantSchema = new mongoose.Schema(
  {
    name: { required: true, trim: true, type: String },
    slug: { index: true, lowercase: true, required: true, trim: true, type: String, unique: true },
    businessType: {
      enum: ["pharmacy", "bakery", "mart", "fastfood", "salon"],
      required: true,
      type: String,
    },
    domain: { default: "", trim: true, type: String },
    invoicePrefix: { default: "", trim: true, type: String },
    taxRate: { default: 0, min: 0, type: Number },
    logo: { default: "", trim: true, type: String },
    address: { default: "", trim: true, type: String },
    phone: { default: "", trim: true, type: String },
    footer: { default: "", trim: true, type: String },
    status: { default: "active", enum: ["active", "disabled"], type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Tenant", tenantSchema);
