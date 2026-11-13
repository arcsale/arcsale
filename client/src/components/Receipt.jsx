import { qtyText } from "../units.js";

function barcodeBars(code) {
  const bars = [];
  let seed = 0;
  for (let i = 0; i < String(code).length; i += 1) {
    seed = (seed * 31 + String(code).charCodeAt(i)) % 97;
    bars.push(1 + (seed % 3));
  }
  return bars;
}

export default function Receipt({ sale, tenant }) {
  if (!sale) return null;
  const name = tenant ? tenant.name : "Your Shop";
  const bars = barcodeBars(sale.invoiceNo);
  const footer = tenant && tenant.footer ? tenant.footer : "Thank you for shopping with us";
  return (
    <div className="mx-auto w-full max-w-md rounded-lg border border-stone-300 bg-white p-6 text-center shadow-sm">
      {tenant && tenant.logo ? (
        <img alt="Shop logo" className="mx-auto mb-2 h-14 w-14 object-contain" src={tenant.logo} />
      ) : null}
      <p className="text-2xl font-bold text-ink">{name}</p>
      {tenant && tenant.address ? <p className="mt-1 text-sm text-stone-600">{tenant.address}</p> : null}
      {tenant && tenant.phone ? <p className="text-sm text-stone-600">{tenant.phone}</p> : null}
      <hr className="my-4 border-dashed border-stone-300" />
      <p className="text-sm tracking-widest text-stone-500">Invoice</p>
      <p className="text-3xl font-bold tracking-wide text-teal">{sale.invoiceNo}</p>
      <div className="mx-auto mt-3 flex h-12 items-stretch justify-center gap-px">
        {bars.map((width, index) => (
          <span className="bg-ink" key={index} style={{ width: `${width * 2}px` }} />
        ))}
      </div>
      <p className="mt-1 text-xs text-stone-500">{sale.invoiceNo}</p>
      <p className="mt-2 text-sm text-stone-600">{new Date(sale.createdAt).toLocaleString()}</p>
      {sale.cashierName ? <p className="text-sm text-stone-600">Cashier {sale.cashierName}</p> : null}
      {sale.branchName ? <p className="text-sm text-stone-600">Branch {sale.branchName}</p> : null}
      {sale.orderType ? (
        <p className="text-sm text-stone-600">
          {sale.orderType}
          {sale.tableNo ? ` | Table ${sale.tableNo}` : ""}
        </p>
      ) : null}
      <hr className="my-4 border-dashed border-stone-300" />
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-stone-200 text-stone-500">
            <th className="py-2 font-bold">Item</th>
            <th className="py-2 text-right font-bold">Qty</th>
            <th className="py-2 text-right font-bold">Rate</th>
            <th className="py-2 text-right font-bold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {sale.items.map((item, index) => (
            <tr className="border-b border-stone-100 align-top" key={index}>
              <td className="py-2 pr-2">
                <span className="font-bold">{item.name}</span>
                {item.variantLabel ? <span className="block text-xs text-stone-500">{item.variantLabel}</span> : null}
                {item.addOns && item.addOns.length > 0 ? (
                  <span className="block text-xs text-stone-500">Add ons: {item.addOns.map((a) => a.name).join(", ")}</span>
                ) : null}
              </td>
              <td className="whitespace-nowrap py-2 text-right">{qtyText(item.qty, item.unit || "piece")}</td>
              <td className="whitespace-nowrap py-2 text-right">Rs {item.price.toFixed(2)}</td>
              <td className="whitespace-nowrap py-2 text-right font-bold">Rs {(item.price * item.qty).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <hr className="my-4 border-dashed border-stone-300" />
      <div className="space-y-1 text-sm">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>Rs {sale.subtotal.toFixed(2)}</span>
        </div>
        {sale.discount > 0 ? (
          <div className="flex justify-between">
            <span>Discount</span>
            <span>Rs {sale.discount.toFixed(2)}</span>
          </div>
        ) : null}
        {sale.tax > 0 ? (
          <div className="flex justify-between">
            <span>Tax</span>
            <span>Rs {sale.tax.toFixed(2)}</span>
          </div>
        ) : null}
        <div className="flex justify-between border-t border-stone-200 pt-2 text-lg font-bold">
          <span>Total</span>
          <span>Rs {sale.total.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Payment</span>
          <span>{sale.paymentMethod === "cash" ? "Cash" : "Card"}</span>
        </div>
        {sale.paymentMethod === "cash" ? (
          <>
            <div className="flex justify-between">
              <span>Cash received</span>
              <span>Rs {sale.cashReceived.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Change</span>
              <span>Rs {sale.change.toFixed(2)}</span>
            </div>
          </>
        ) : null}
        <div className="flex justify-between">
          <span>Status</span>
          <span>{sale.status === "voided" ? "Voided" : "Completed"}</span>
        </div>
      </div>
      <hr className="my-4 border-dashed border-stone-300" />
      <p className="text-sm text-stone-600">{footer}</p>
      <p className="mt-2 text-sm font-bold text-teal">Powered by Arcignite</p>
    </div>
  );
}
