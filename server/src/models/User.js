const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    tenantId: {
      default: null,
      ref: "Tenant",
      type: mongoose.Schema.Types.ObjectId,
    },
    branchId: {
      default: null,
      ref: "Branch",
      type: mongoose.Schema.Types.ObjectId,
    },
    name: { required: true, trim: true, type: String },
    email: { index: true, lowercase: true, required: true, trim: true, type: String, unique: true },
    password: { required: true, type: String },
    role: { enum: ["superadmin", "owner", "cashier"], required: true, type: String },
  },
  { timestamps: true }
);

userSchema.index({ tenantId: 1 });

userSchema.pre("save", async function hashPassword(next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  return next();
});

userSchema.methods.checkPassword = function checkPassword(password) {
  return bcrypt.compare(password, this.password);
};

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    branchId: this.branchId,
    email: this.email,
    id: this._id,
    name: this.name,
    role: this.role,
    tenantId: this.tenantId,
  };
};

module.exports = mongoose.model("User", userSchema);
