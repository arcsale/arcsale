import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";

import { qtyText } from "../units.js";

export default function KitchenTab() {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");

  const loadKitchen = useCallback(async () => {
    const data = await api("/reports/kitchen");
    setOrders(data.orders);
  }, []);

  useEffect(() => {
    loadKitchen().catch((err) => setError(err.message));
  }, [loadKitchen]);

  return (
    <section className="mt-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Kitchen Orders</h2>
        <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" onClick={loadKitchen} type="button">
          Refresh
        </button>
      </div>
      <p className="text-sm text-stone-600">Today orders with order type and table number, newest first.</p>
      {error ? <p className="mt-3 text-sm font-bold text-red-700">{error}</p> : null}
      {orders.length === 0 ? (
        <p className="mt-3 text-stone-600">No orders today.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {orders.map((order) => (
            <li className="rounded-lg border border-stone-200 bg-cream p-4" key={order.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-bold">{order.invoiceNo}</p>
                <p className="text-sm font-bold text-teal">
                  {order.orderType ? order.orderType : "Counter"}
                  {order.tableNo ? ` | Table ${order.tableNo}` : ""}
                </p>
                <span className="font-bold">Rs {order.total.toFixed(2)}</span>
              </div>
              <ul className="mt-2 space-y-1 text-sm text-stone-600">
                {order.items.map((item, index) => (
                  <li key={`${item.productId}-${index}`}>
                    {item.name}
                    {item.variantLabel ? ` ${item.variantLabel}` : ""} x {qtyText(item.qty, item.unit)}
                    {item.addOns && item.addOns.length > 0 ? ` | Add ons: ${item.addOns.map((a) => a.name).join(", ")}` : ""}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-stone-500">{new Date(order.createdAt).toLocaleTimeString()}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
