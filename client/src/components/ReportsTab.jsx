import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { isDecimalUnit, qtyText } from "../units.js";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function monthAgoStr() {
  return new Date(Date.now() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export default function ReportsTab({ isOwner, products, shop }) {
  const [date, setDate] = useState(todayStr());
  const [daily, setDaily] = useState(null);
  const [lowStock, setLowStock] = useState([]);
  const [productWise, setProductWise] = useState([]);
  const [wastage, setWastage] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [wasteForm, setWasteForm] = useState({ productId: "", qty: "", reason: "", variantLabel: "" });

  const loadAll = useCallback(async (day) => {
    const [dailyData, lowData, wiseData, wasteData] = await Promise.all([
      api(`/reports/daily?date=${day}`),
      api("/reports/low-stock?threshold=10"),
      api(`/reports/product-wise?dateFrom=${monthAgoStr()}&dateTo=${todayStr()}`),
      api("/wastage"),
    ]);
    setDaily(dailyData);
    setLowStock(lowData.products);
    setProductWise(wiseData.products);
    setWastage(wasteData.wastage);
  }, []);

  useEffect(() => {
    loadAll(date).catch((err) => setError(err.message));
  }, [date, loadAll]);

  const selectedProduct = products.find((p) => p.id === wasteForm.productId);

  async function handleWastage(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/wastage", {
        body: JSON.stringify({
          productId: wasteForm.productId,
          qty: Number(wasteForm.qty),
          reason: wasteForm.reason,
          variantLabel: wasteForm.variantLabel || "",
        }),
        method: "POST",
      });
      setMessage("Wastage recorded and stock updated");
      setWasteForm({ productId: "", qty: "", reason: "", variantLabel: "" });
      loadAll(date);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="mt-4 space-y-6">
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Daily Report</h2>
          <input
            className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
            onChange={(e) => setDate(e.target.value)}
            type="date"
            value={date}
          />
        </div>
        {error ? <p className="mt-3 text-sm font-bold text-red-700">{error}</p> : null}
        {message ? <p className="mt-3 text-sm font-bold text-leaf">{message}</p> : null}
        {daily ? (
          <div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Sales total", `Rs ${daily.salesTotal.toFixed(2)}`],
                ["Items sold", String(daily.itemsSold)],
                ["Returns", `Rs ${daily.returnsTotal.toFixed(2)}`],
                ["Net", `Rs ${daily.net.toFixed(2)}`],
              ].map(([label, value]) => (
                <div className="rounded-lg border border-stone-200 bg-cream p-4" key={label}>
                  <p className="text-sm text-stone-600">{label}</p>
                  <p className="text-xl font-bold text-teal">{value}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm text-stone-600">
              {daily.salesCount} sales | {daily.returnsCount} returns | {daily.date}
            </p>
            {daily.perBranch && daily.perBranch.length > 1 ? (
              <table className="mt-4 w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200">
                    <th className="py-2">Branch</th>
                    <th className="py-2">Sales</th>
                    <th className="py-2">Items</th>
                    <th className="py-2">Returns</th>
                    <th className="py-2">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {daily.perBranch.map((branch) => (
                    <tr className="border-b border-stone-100" key={branch.branchId || "main"}>
                      <td className="py-2 font-bold">{branch.branchName}</td>
                      <td className="py-2">Rs {branch.salesTotal.toFixed(2)}</td>
                      <td className="py-2">{branch.itemsSold}</td>
                      <td className="py-2">Rs {branch.returnsTotal.toFixed(2)}</td>
                      <td className="py-2 font-bold">Rs {branch.net.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </div>
        ) : (
          <p className="mt-3 text-stone-600">Loading report</p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold">Low Stock</h2>
          {lowStock.length === 0 ? (
            <p className="mt-3 text-stone-600">No low stock items.</p>
          ) : (
            <ul className="mt-3 divide-y divide-stone-200">
              {lowStock.map((product, index) => (
                <li className="flex items-center justify-between gap-3 py-2" key={`${product.id}-${product.variantLabel || ""}-${index}`}>
                  <div>
                    <p className="font-bold">{product.name}</p>
                    <p className="text-sm text-stone-600">{product.category}</p>
                  </div>
                  <span className={`font-bold ${product.stock <= 5 ? "text-red-700" : "text-amber-800"}`}>{qtyText(product.stock, product.unit)} left</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold">Product Wise Sales, last 30 days</h2>
          {productWise.length === 0 ? (
            <p className="mt-3 text-stone-600">No sales in this period.</p>
          ) : (
            <ul className="mt-3 divide-y divide-stone-200">
              {productWise.map((product) => (
                <li className="flex items-center justify-between gap-3 py-2" key={`${product.productId}-${product.variantLabel || ""}`}>
                  <div>
                    <p className="font-bold">
                      {product.name}
                      {product.variantLabel ? ` ${product.variantLabel}` : ""}
                    </p>
                    <p className="text-sm text-stone-600">
                      Sold {qtyText(product.qtySold, product.unit)}
                      {product.returnedQty > 0 ? ` | Returned ${qtyText(product.returnedQty, product.unit)} | Net ${qtyText(product.netQty, product.unit)}` : ""}
                    </p>
                  </div>
                  <span className="font-bold">Rs {product.revenue.toFixed(2)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {shop && (shop.businessType === "bakery" || shop.businessType === "mart") && isOwner ? (
        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold">Wastage</h2>
          <p className="text-sm text-stone-600">Record expired or damaged fresh items. Stock is reduced at once.</p>
          <form className="mt-4 flex flex-wrap gap-2" onSubmit={handleWastage}>
            <select
              className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
              onChange={(e) => setWasteForm({ ...wasteForm, productId: e.target.value, variantLabel: "" })}
              required
              value={wasteForm.productId}
            >
              <option value="">Select product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
            {selectedProduct && selectedProduct.variants && selectedProduct.variants.length > 0 ? (
              <select
                className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                onChange={(e) => setWasteForm({ ...wasteForm, variantLabel: e.target.value })}
                value={wasteForm.variantLabel}
              >
                <option value="">Base stock</option>
                {selectedProduct.variants.map((variant) => (
                  <option key={variant.label} value={variant.label}>
                    {variant.label}
                  </option>
                ))}
              </select>
            ) : null}
            <input
              className="w-24 rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
              min={selectedProduct && isDecimalUnit(selectedProduct.unit) ? "0.1" : "1"}
              onChange={(e) => setWasteForm({ ...wasteForm, qty: e.target.value })}
              placeholder="Qty"
              required
              step={selectedProduct && isDecimalUnit(selectedProduct.unit) ? "0.1" : "1"}
              type="number"
              value={wasteForm.qty}
            />
            {selectedProduct ? <span className="self-center text-sm font-bold text-stone-600">{selectedProduct.unit || "piece"}</span> : null}
            <input
              className="min-w-0 flex-1 rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
              onChange={(e) => setWasteForm({ ...wasteForm, reason: e.target.value })}
              placeholder="Reason"
              value={wasteForm.reason}
            />
            <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" type="submit">
              Record wastage
            </button>
          </form>
          {wastage.length > 0 ? (
            <ul className="mt-4 divide-y divide-stone-200">
              {wastage.slice(0, 10).map((record) => (
                <li className="py-2 text-sm" key={record.id}>
                  <span className="font-bold">
                    {record.productName}
                    {record.variantLabel ? ` ${record.variantLabel}` : ""}
                  </span>
                  {` | ${qtyText(record.qty, record.unit)} | ${record.reason || "No reason"} | ${new Date(record.createdAt).toLocaleDateString()}`}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
