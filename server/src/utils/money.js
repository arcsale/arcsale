function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

// Discount is applied first, then tax is charged on the amount after
// discount. Returns subtotal, discount, tax and total, all rounded.
function calcTotals(items, discountType, discountValue, taxRate) {
  const subtotal = round2(items.reduce((sum, item) => sum + item.price * item.qty, 0));
  let discount = 0;
  if (discountType === "percent") {
    discount = round2((subtotal * Math.max(0, Number(discountValue) || 0)) / 100);
  } else {
    discount = round2(Math.max(0, Number(discountValue) || 0));
  }
  if (discount > subtotal) discount = subtotal;
  const taxable = round2(subtotal - discount);
  const tax = round2((taxable * (Number(taxRate) || 0)) / 100);
  const total = round2(taxable + tax);
  return { discount, subtotal, tax, taxable, total };
}

module.exports = { calcTotals, round2 };
