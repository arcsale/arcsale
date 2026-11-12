const jwt = require("jsonwebtoken");

function getTokenFromHeader(req) {
  const header = req.headers.authorization || "";
  const parts = header.split(" ");
  if (parts.length === 2 && parts[0] === "Bearer") return parts[1];
  return null;
}

function requireAuth(req, res, next) {
  const token = getTokenFromHeader(req);
  if (!token) {
    return res.status(401).json({ message: "Login required" });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      branchId: payload.branchId || null,
      id: payload.id,
      role: payload.role,
      tenantId: payload.tenantId || null,
    };
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Login session is not valid" });
  }
}

function requireRole(roles) {
  return function checkRole(req, res, next) {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have access to this" });
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
