// Units each business type sells in. A mart sells sugar by the kg and
// oil by the liter, a pharmacy sells medicine by the strip or bottle,
// and so on. The lists here are the only units a shop of that type can
// use; the Add Product form offers exactly these.
const UNITS_BY_TYPE = {
  bakery: ["piece", "kg", "gram", "packet", "box", "dozen"],
  fastfood: ["piece", "serving", "liter", "ml"],
  mart: ["piece", "kg", "gram", "liter", "ml", "packet", "box", "dozen"],
  pharmacy: ["piece", "strip", "box", "bottle", "tube", "ml"],
  salon: ["piece", "bottle", "ml"],
};

// Fallback for any other business type.
const GENERIC_UNITS = ["piece", "kg", "gram", "liter", "ml", "packet", "box", "dozen"];

// Units sold in fractions: 0.5 kg sugar, 1.5 liter oil. Every other
// unit is counted in whole numbers only.
const DECIMAL_UNITS = ["kg", "gram", "liter", "ml"];

const { round2 } = require("./money");

function unitsFor(businessType) {
  return UNITS_BY_TYPE[businessType] || GENERIC_UNITS;
}

function allUnits() {
  return [...new Set([...GENERIC_UNITS, ...Object.values(UNITS_BY_TYPE).flat()])];
}

function isDecimalUnit(unit) {
  return DECIMAL_UNITS.includes(unit);
}

function isValidUnit(unit, businessType) {
  if (!unit || typeof unit !== "string") return false;
  return unitsFor(businessType).includes(unit);
}

// Check a quantity against its unit. Returns { ok, qty } with the
// quantity rounded to 2 decimals, or { ok: false, error } when the
// quantity is zero, negative, not a number, or fractional for a
// whole-number unit.
function cleanQty(value, unit) {
  const qty = Number(value);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { error: "Quantity must be more than zero", ok: false };
  }
  const rounded = round2(qty);
  if (rounded <= 0) {
    return { error: "Quantity must be more than zero", ok: false };
  }
  if (!isDecimalUnit(unit) && !Number.isInteger(rounded)) {
    return { error: `Quantity for ${unit} must be a whole number`, ok: false };
  }
  return { ok: true, qty: rounded };
}

module.exports = { allUnits, cleanQty, isDecimalUnit, isValidUnit, unitsFor };
