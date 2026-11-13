import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { isDecimalUnit, pricePerText, qtyText } from "../units.js";

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

// Refund preview uses the same rule as the server: the refund for a
// line is its share of the amount actually paid, discount and tax
// included, so the preview matches the refund on the receipt.
function lineRefund(sale, lineSubtotal) {
  if (!sale || sale.subtotal <= 0) return 0;
  const discountShare = round2((sale.discount * lineSubtotal) / sale.subtotal);
  const taxable = round2(lineSubtotal - discountShare);
  const taxableTotal = round2(sale.subtotal - sale.discount);
  const taxShare = taxableTotal > 0 ? round2((sale.tax * taxable) / taxableTotal) : 0;
  return round2(taxable + taxShare);
}

export default function ReturnsTab({ onStockChanged }) {
  const [invoiceNo, setInvoiceNo] = useState("");
  const [sale, setSale] = useState(null);
  const [returnQty, setReturnQty] = useState({});
  const [reason, setReason] = useState("");
  const [returns, setReturns] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const loadReturns = useCallback(async () => {
    const data = await api("/returns");
    setReturns(data.returns);
  }, []);

  useEffect(() => {
    loadReturns().catch((err) => setError(err.message));
  }, [loadReturns]);

  async function handleSearch(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const data = await api(`/sales/${encodeURIComponent(invoiceNo.trim())}`);
      setSale(data.sale);
      setReturnQty({});
    } catch (err) {
      setSale(null);
      setError(err.message);
    }
  }

  const previewItems = sale
    ? sale.items
        .map((item, index) => {
          const qty = Number(returnQty[index] || 0);
          if (qty <= 0) return null;
          const refund = lineRefund(sale, round2(item.price * qty));
          return { ...item, qty, refund };
        })
        .filter(Boolean)
    : [];

  // A return quantity follows the unit the item was sold in: fractions
  // for kg, gram, liter and ml, whole numbers for everything else,
  // and never more than was bought.
  function clampReturnQty(value, item) {
    const raw = Number(value) || 0;
    const capped = Math.max(0, Math.min(item.qty, raw));
    return isDecimalUnit(item.unit) ? round2(capped) : Math.floor(capped);
  }
  const previewRefund = round2(previewItems.reduce((sum, item) => sum + item.refund, 0));

  async function handleSubmit(event) {
    event.preventDefault();
    if (!sale || previewItems.length === 0) {
      setError("Select at least one item to return");
      return;
    }
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const data = await api("/returns", {
        body: JSON.stringify({
          invoiceNo: sale.invoiceNo,
          items: previewItems.map((item) => ({ productId: item.productId, qty: item.qty, variantLabel: item.variantLabel || "" })),
          reason,
        }),
        method: "POST",
      });
      setMessage(`Return complete. Refund Rs ${data.return.refundAmount.toFixed(2)}. Sale is now ${data.saleStatus}.`);
      setSale(null);
      setReturnQty({});
      setReason("");
      setInvoiceNo("");
      loadReturns();
      if (onStockChanged) onStockChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-4 space-y-6">
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold">Returns</h2>
        <p className="text-sm text-stone-600">Find a sale by invoice or receipt number, then select the items to return.</p>
        <form className="mt-4 flex flex-wrap gap-2" onSubmit={handleSearch}>
          <input
            className="min-w-0 flex-1 rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
            onChange={(e) => setInvoiceNo(e.target.value)}
            placeholder="Invoice number, for example CITY-000001"
            value={invoiceNo}
          />
          <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" type="submit">
            Find sale
          </button>
        </form>
        {error ? <p className="mt-3 text-sm font-bold text-red-700">{error}</p> : null}
        {message ? <p className="mt-3 text-sm font-bold text-leaf">{message}</p> : null}

        {sale ? (
          <form className="mt-4" onSubmit={handleSubmit}>
            <p className="font-bold">
              {sale.invoiceNo} | Rs {sale.total.toFixed(2)} | {sale.status}
            </p>
            <ul className="mt-3 space-y-3">
              {sale.items.map((item, index) => (
                <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-cream p-3" key={`${item.productId}-${item.variantLabel || ""}-${index}`}>
                  <div>
                    <p className="font-bold">
                      {item.name}
                      {item.variantLabel ? ` ${item.variantLabel}` : ""}
                    </p>
                    <p className="text-sm text-stone-600">
                      {pricePerText(item.price, item.unit)} | Bought {qtyText(item.qty, item.unit)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-bold" htmlFor={`return-${index}`}>
                      Return
                    </label>
                    <input
                      className="w-20 rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal"
                      id={`return-${index}`}
                      max={item.qty}
                      min="0"
                      onChange={(e) => setReturnQty((prev) => ({ ...prev, [index]: clampReturnQty(e.target.value, item) }))}
                      step={isDecimalUnit(item.unit) ? "0.1" : "1"}
                      type="number"
                      value={returnQty[index] || ""}
                    />
                    <span className="w-24 text-right text-sm font-bold">
                      Rs {returnQty[index] > 0 ? lineRefund(sale, round2(item.price * returnQty[index])).toFixed(2) : "0.00"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              <input
                className="min-w-0 flex-1 rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for return"
                value={reason}
              />
              <button className="rounded-md bg-teal px-4 py-2 font-bold text-white disabled:opacity-60" disabled={previewItems.length === 0 || loading} type="submit">
                {loading ? "Please wait" : `Return and refund Rs ${previewRefund.toFixed(2)}`}
              </button>
            </div>
          </form>
        ) : null}
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold">Return History</h2>
        {returns.length === 0 ? (
          <p className="mt-3 text-stone-600">No returns yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-stone-200">
            {returns.map((ret) => (
              <li className="py-3" key={ret.id}>
                <p className="font-bold">
                  {ret.invoiceNo} | Refund Rs {ret.refundAmount.toFixed(2)}
                </p>
                <p className="text-sm text-stone-600">
                  {new Date(ret.createdAt).toLocaleString()}
                  {ret.reason ? ` | ${ret.reason}` : ""}
                </p>
                <p className="text-sm text-stone-600">
                  {ret.items.map((item) => `${item.name}${item.variantLabel ? ` ${item.variantLabel}` : ""} x ${qtyText(item.qty, item.unit)}`).join(", ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
