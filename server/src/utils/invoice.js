const Branch = require("../models/Branch");
const Counter = require("../models/Counter");

function derivePrefix(name) {
  const words = String(name || "")
    .split(/\s+/)
    .filter(Boolean);
  const initials = words
    .map((word) => word[0].toUpperCase())
    .join("")
    .replace(/[^A-Z]/g, "");
  return initials.slice(0, 4) || "INV";
}

// Returns the next invoice number for one tenant and branch, for example
// CITY-000001 for the main store, LHR-000001 for the Lahore branch and
// KHI-000001 for the Karachi branch. Numbers are sequential per tenant
// and branch and are never shared with another shop or branch. A branch
// with its own invoice prefix uses that prefix; otherwise the shop
// prefix is used.
async function nextInvoiceNo(tenant, branchId) {
  let prefix = tenant.invoicePrefix || derivePrefix(tenant.name);
  if (branchId) {
    const branch = await Branch.findById(branchId).lean();
    if (branch && branch.invoicePrefix) prefix = branch.invoicePrefix;
  }
  const key = { branchId: branchId || null, tenantId: tenant._id };
  const counter = await Counter.findOneAndUpdate(
    key,
    { $inc: { seq: 1 }, $setOnInsert: { prefix } },
    { new: true, upsert: true }
  );
  return `${counter.prefix}-${String(counter.seq).padStart(6, "0")}`;
}

module.exports = { derivePrefix, nextInvoiceNo };
