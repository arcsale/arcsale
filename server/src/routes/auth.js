const express = require("express");
const jwt = require("jsonwebtoken");
const { requireAuth, requireRole } = require("../middleware/auth");
const Tenant = require("../models/Tenant");
const User = require("../models/User");

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    {
      branchId: user.branchId ? String(user.branchId) : null,
      id: String(user._id),
      role: user.role,
      tenantId: user.tenantId ? String(user.tenantId) : null,
    },
    process.env.JWT_SECRET,
    { expiresIn: "12h" }
  );
}

// No tenant middleware here: the profile loads the shop from the
// login itself, never from the request, and a super admin has no shop
// on their login, so scoping this call to a shop would refuse it.
router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    let tenant = null;
    if (user.tenantId) {
      tenant = await Tenant.findById(user.tenantId).select("businessType name slug").lean();
    }
    return res.json({ tenant, user: user.toSafeObject() });
  } catch (error) {
    return res.status(500).json({ message: "Profile could not be loaded" });
  }
});

// Change only your own display name. The login itself decides who you
// are, so nobody can rename another account through this route.
router.patch("/me", requireAuth, async (req, res) => {
  try {
    const name = String((req.body && req.body.name) || "").trim();
    if (!name) {
      return res.status(400).json({ message: "Name is required" });
    }
    if (name.length > 60) {
      return res.status(400).json({ message: "Name is too long" });
    }
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    user.name = name;
    await user.save();
    return res.json({ user: user.toSafeObject() });
  } catch (error) {
    return res.status(500).json({ message: "Name could not be saved" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: "Email or password is wrong" });
    }
    const ok = await user.checkPassword(password);
    if (!ok) {
      return res.status(401).json({ message: "Email or password is wrong" });
    }

    if (user.tenantId) {
      const tenant = await Tenant.findById(user.tenantId).select("status").lean();
      if (tenant && tenant.status !== "active") {
        return res.status(403).json({ message: "This shop is deactivated" });
      }
    }

    let tenantSlug = null;
    if (user.tenantId) {
      const tenant = await Tenant.findById(user.tenantId).select("slug").lean();
      tenantSlug = tenant ? tenant.slug : null;
    }

    return res.json({
      token: signToken(user),
      user: { ...user.toSafeObject(), tenantSlug },
    });
  } catch (error) {
    return res.status(500).json({ message: "Login failed, please try again" });
  }
});

router.post("/register-owner", requireAuth, requireRole(["superadmin"]), async (req, res) => {
  try {
    const { branchId, email, name, password, tenantId } = req.body || {};
    if (!tenantId || !name || !email || !password) {
      return res.status(400).json({ message: "Tenant, name, email and password are required" });
    }
    const tenant = await Tenant.findById(tenantId);
    if (!tenant) {
      return res.status(404).json({ message: "Shop not found" });
    }
    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: "This email is already registered" });
    }
    const owner = await User.create({
      branchId: branchId || null,
      email: String(email).toLowerCase().trim(),
      name,
      password,
      role: "owner",
      tenantId: tenant._id,
    });
    return res.status(201).json({ user: owner.toSafeObject() });
  } catch (error) {
    return res.status(500).json({ message: "Owner could not be created" });
  }
});

// Create a staff user for a shop. The super admin may create staff for
// any shop; a shop owner may create cashiers for their own shop only.
// A cashier can be fixed to one branch, so they only see that branch.
router.post("/register-user", requireAuth, requireRole(["superadmin", "owner"]), async (req, res) => {
  try {
    const { branchId, email, name, password, role, tenantId } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    const cleanRole = role === "owner" && req.user.role === "superadmin" ? "owner" : "cashier";
    const ownerTenantId = req.user.role === "superadmin" ? tenantId : req.user.tenantId;
    if (!ownerTenantId) {
      return res.status(400).json({ message: "Shop is required" });
    }
    const tenant = await Tenant.findById(ownerTenantId);
    if (!tenant) {
      return res.status(404).json({ message: "Shop not found" });
    }
    let cleanBranchId = null;
    if (branchId) {
      const Branch = require("../models/Branch");
      const branch = await Branch.findOne({ _id: branchId, tenantId: tenant._id });
      if (!branch) {
        return res.status(404).json({ message: "Branch not found" });
      }
      cleanBranchId = branch._id;
    }
    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: "This email is already registered" });
    }
    const staff = await User.create({
      branchId: cleanBranchId,
      email: String(email).toLowerCase().trim(),
      name,
      password,
      role: cleanRole,
      tenantId: tenant._id,
    });
    return res.status(201).json({ user: staff.toSafeObject() });
  } catch (error) {
    return res.status(500).json({ message: "User could not be created" });
  }
});

module.exports = router;
