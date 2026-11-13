// Units each business type sells in. Mirrors server/src/utils/units.js,
// so the form offers exactly the units the server accepts.
const UNITS_BY_TYPE = {
  bakery: ["piece", "kg", "gram", "packet", "box", "dozen"],
  fastfood: ["piece", "serving", "liter", "ml"],
  mart: ["piece", "kg", "gram", "liter", "ml", "packet", "box", "dozen"],
  pharmacy: ["piece", "strip", "box", "bottle", "tube", "ml"],
  salon: ["piece", "bottle", "ml"],
};

const GENERIC_UNITS = ["piece", "kg", "gram", "liter", "ml", "packet", "box", "dozen"];

// Units sold in fractions: 0.5 kg sugar, 1.5 liter oil. Every other
// unit is counted in whole numbers only.
const DECIMAL_UNITS = ["kg", "gram", "liter", "ml"];

export function unitsFor(businessType) {
  return UNITS_BY_TYPE[businessType] || GENERIC_UNITS;
}

export function isDecimalUnit(unit) {
  return DECIMAL_UNITS.includes(unit);
}

// Quantity with its unit, for example "1.5 kg" or "2 piece".
export function qtyText(qty, unit) {
  const value = Number(qty);
  const text = Number.isInteger(value) ? String(value) : String(Math.round((value + Number.EPSILON) * 100) / 100);
  return unit ? `${text} ${unit}` : text;
}

// Price line for a product, for example "Rs 200 per kg".
export function pricePerText(price, unit) {
  return `Rs ${price} per ${unit || "piece"}`;
}
