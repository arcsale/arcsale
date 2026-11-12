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
  return (
    <div className="mx-auto w-full max-w-sm rounded-lg border border-stone-300 bg-white p-5 text-center shadow-sm">
      {tenant && tenant.logo ? (
        <img alt="Shop logo" className="mx-auto mb-2 h-12 w-12 object-contain" src={tenant.logo} />
      ) : null}
      <p className="text-xl font-bold text-ink">{name}</p>
      {tenant && tenant.address ? <p className="text-sm text-stone-600">{tenant.address}</p> : null}
      {tenant && tenant.phone ? <p className="text-sm text-stone-600">{tenant.phone}</p> : null}
      <hr className="my-3 border-dashed border-stone-300" />
      <p className="text-sm text-stone-600">Invoice</p>
      <p className="text-2xl font-bold tracking-wide text-teal">{sale.invoiceNo}</p>
      <div className="mx-auto mt-2 flex h-10 items-stretch justify-center gap-px">
        {bars.map((width, index) => (
          <span className="bg-ink" key={index} style={{ width: `${width * 2}px` }} />
        ))}
      </div>
      <p className="mt-1 text-xs text-stone-500">{new Date(sale.createdAt).toLocaleString()}</p>
      <hr className="my-3 border-dashed border-stone-300" />
      <div className="space-y-1 text-left text-sm">
        {sale.items.map((item, index) => (
          <div className="flex justify-between" key={index}>
            <span>
              {item.name} x {item.qty}
            </span>
            <span>Rs {(item.price * item.qty).toFixed(2)}</span>
          </div>
        ))}
      </div>
      <hr className="my-3 border-dashed border-stone-300" />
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
        <div className="flex justify-between text-base font-bold">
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
      <hr className="my-3 border-dashed border-stone-300" />
      <p className="text-sm text-stone-600">Thank you for shopping with us</p>
      <p className="mt-2 text-sm font-bold text-teal">Powered by Arcignite</p>
    </div>
  );
}
