const mongoose = require("mongoose");

function collectTenantIds(req) {
  const found = [];
  const sources = [req.body, req.query, req.params];
  for (const source of sources) {
    if (source && source.tenantId) found.push(String(source.tenantId));
  }
  return found;
}

function isValidId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

function enforceTenant(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: "Login required" });
  }

  if (req.user.role === "superadmin") {
    const requested = collectTenantIds(req);
    for (const id of requested) {
      if (!isValidId(id)) {
        return res.status(400).json({ message: "Tenant id is not valid" });
      }
    }
    return next();
  }

  if (!req.user.tenantId) {
    return res.status(403).json({ message: "Your account has no shop assigned" });
  }

  const requested = collectTenantIds(req);
  for (const id of requested) {
    if (id !== String(req.user.tenantId)) {
      return res.status(403).json({ message: "You cannot access another shop data" });
    }
  }

  req.tenantId = req.user.tenantId;
  return next();
}

module.exports = { enforceTenant };
