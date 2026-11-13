import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { isDecimalUnit, qtyText } from "../units.js";

export default function BranchesTab({ isOwner, products }) {
  const [branches, setBranches] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ address: "", city: "", invoicePrefix: "", name: "", phone: "" });
  const [transferForm, setTransferForm] = useState({ fromBranchId: "", productId: "", qty: "", toBranchId: "", variantLabel: "" });
  const [staffForm, setStaffForm] = useState({ branchId: "", email: "", name: "", password: "" });

  const loadAll = useCallback(async () => {
    const [branchData, transferData] = await Promise.all([api("/branches"), api("/branches/transfers/list")]);
    setBranches(branchData.branches);
    setTransfers(transferData.transfers);
  }, []);

  useEffect(() => {
    loadAll().catch((err) => setError(err.message));
  }, [loadAll]);

  function branchName(id) {
    if (!id) return "Main store";
    const branch = branches.find((b) => String(b.id) === String(id));
    return branch ? branch.name : "Branch";
  }

  const selectedProduct = products.find((p) => p.id === transferForm.productId);

  async function handleCreate(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const data = await api("/branches", { body: JSON.stringify(form), method: "POST" });
      setMessage(`Branch ${data.branch.name} created`);
      setForm({ address: "", city: "", invoicePrefix: "", name: "", phone: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleTransfer(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/branches/transfer", {
        body: JSON.stringify({
          fromBranchId: transferForm.fromBranchId || null,
          productId: transferForm.productId,
          qty: Number(transferForm.qty),
          toBranchId: transferForm.toBranchId || null,
          variantLabel: transferForm.variantLabel || "",
        }),
        method: "POST",
      });
      setMessage("Stock transfer recorded");
      setTransferForm({ fromBranchId: "", productId: "", qty: "", toBranchId: "", variantLabel: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStaff(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/auth/register-user", {
        body: JSON.stringify({
          branchId: staffForm.branchId || null,
          email: staffForm.email,
          name: staffForm.name,
          password: staffForm.password,
          role: "cashier",
        }),
        method: "POST",
      });
      setMessage(`Cashier ${staffForm.name} created`);
      setStaffForm({ branchId: "", email: "", name: "", password: "" });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="mt-4 space-y-6">
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold">Branches</h2>
        <p className="text-sm text-stone-600">Each branch has its own invoice prefix and its own stock. The owner sees all branches. A cashier fixed to a branch only sees that branch.</p>
        {error ? <p className="mt-3 text-sm font-bold text-red-700">{error}</p> : null}
        {message ? <p className="mt-3 text-sm font-bold text-leaf">{message}</p> : null}
        {branches.length === 0 ? (
          <p className="mt-3 text-stone-600">No branches yet. Sales use the main store invoice prefix.</p>
        ) : (
          <ul className="mt-4 divide-y divide-stone-200">
            {branches.map((branch) => (
              <li className="py-3" key={branch.id}>
                <p className="font-bold">{branch.name}</p>
                <p className="text-sm text-stone-600">
                  {branch.city}
                  {branch.address ? ` | ${branch.address}` : ""}
                  {branch.invoicePrefix ? ` | Invoices ${branch.invoicePrefix}-0001` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
        {isOwner ? (
          <form className="mt-4 grid gap-3 md:grid-cols-3" onSubmit={handleCreate}>
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Branch name" required value={form.name} />
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" value={form.city} />
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })} placeholder="Invoice prefix, for example LHR" value={form.invoicePrefix} />
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Address" value={form.address} />
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" value={form.phone} />
            <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" type="submit">
              Add branch
            </button>
          </form>
        ) : null}
      </div>

      {isOwner ? (
        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold">Stock Transfer</h2>
          <p className="text-sm text-stone-600">Move stock between the main store and branches. Every transfer is recorded.</p>
          <form className="mt-4 grid gap-3 md:grid-cols-3" onSubmit={handleTransfer}>
            <select
              className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
              onChange={(e) => setTransferForm({ ...transferForm, productId: e.target.value, variantLabel: "" })}
              required
              value={transferForm.productId}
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
                onChange={(e) => setTransferForm({ ...transferForm, variantLabel: e.target.value })}
                value={transferForm.variantLabel}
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
              className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
              min={selectedProduct && isDecimalUnit(selectedProduct.unit) ? "0.1" : "1"}
              onChange={(e) => setTransferForm({ ...transferForm, qty: e.target.value })}
              placeholder="Quantity"
              required
              step={selectedProduct && isDecimalUnit(selectedProduct.unit) ? "0.1" : "1"}
              type="number"
              value={transferForm.qty}
            />
            {selectedProduct ? <span className="self-center text-sm font-bold text-stone-600">{selectedProduct.unit || "piece"}</span> : null}
            <select
              className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
              onChange={(e) => setTransferForm({ ...transferForm, fromBranchId: e.target.value })}
              value={transferForm.fromBranchId}
            >
              <option value="">From main store</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  From {branch.name}
                </option>
              ))}
            </select>
            <select
              className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
              onChange={(e) => setTransferForm({ ...transferForm, toBranchId: e.target.value })}
              required
              value={transferForm.toBranchId}
            >
              <option value="">To branch</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  To {branch.name}
                </option>
              ))}
            </select>
            <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" type="submit">
              Transfer stock
            </button>
          </form>
          {transfers.length > 0 ? (
            <ul className="mt-4 divide-y divide-stone-200">
              {transfers.slice(0, 10).map((transfer) => (
                <li className="py-2 text-sm" key={transfer.id}>
                  <span className="font-bold">
                    {transfer.productName}
                    {transfer.variantLabel ? ` ${transfer.variantLabel}` : ""}
                  </span>
                  {` | ${qtyText(transfer.qty, transfer.unit)} | ${branchName(transfer.fromBranchId)} to ${branchName(transfer.toBranchId)} | ${new Date(transfer.createdAt).toLocaleString()}`}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {isOwner ? (
        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold">Branch Cashier</h2>
          <p className="text-sm text-stone-600">Create a cashier fixed to one branch. They only sell and report for that branch.</p>
          <form className="mt-4 grid gap-3 md:grid-cols-3" onSubmit={handleStaff}>
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} placeholder="Cashier name" required value={staffForm.name} />
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} placeholder="Cashier email" required type="email" value={staffForm.email} />
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} placeholder="Password" required type="password" value={staffForm.password} />
            <select
              className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
              onChange={(e) => setStaffForm({ ...staffForm, branchId: e.target.value })}
              required
              value={staffForm.branchId}
            >
              <option value="">Select branch</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
            <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" type="submit">
              Create cashier
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
