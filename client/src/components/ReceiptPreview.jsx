import { qtyText } from "../units.js";

// Sample receipt shown where the shop branding is previewed. It
// mirrors the real receipt layout, with one sample item sold by unit.
export default function ReceiptPreview({ tenant }) {
  const name = tenant ? tenant.name : "Your Shop";
  const type = tenant ? tenant.businessType : "Shop";
  const footer = tenant && tenant.footer ? tenant.footer : "Thank you for shopping with us";
  return (
    <div className="mx-auto w-full max-w-sm rounded-lg border border-stone-300 bg-white p-6 text-center shadow-sm">
      {tenant && tenant.logo ? (
        <img alt="Shop logo" className="mx-auto mb-2 h-14 w-14 object-contain" src={tenant.logo} />
      ) : null}
      <p className="text-2xl font-bold text-ink">{name}</p>
      <p className="mt-1 text-sm text-stone-600">{type}</p>
      <p className="mt-1 text-sm text-stone-600">Sample receipt</p>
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
          <tr className="border-b border-stone-100">
            <td className="py-2 pr-2 font-bold">Sample item</td>
            <td className="whitespace-nowrap py-2 text-right">{qtyText(1.5, "kg")}</td>
            <td className="whitespace-nowrap py-2 text-right">Rs 100.00</td>
            <td className="whitespace-nowrap py-2 text-right font-bold">Rs 150.00</td>
          </tr>
        </tbody>
      </table>
      <hr className="my-4 border-dashed border-stone-300" />
      <div className="flex justify-between text-sm font-bold">
        <span>Total</span>
        <span>Rs 150.00</span>
      </div>
      <hr className="my-4 border-dashed border-stone-300" />
      <p className="text-sm text-stone-600">{footer}</p>
      <p className="mt-2 text-sm font-bold text-teal">Powered by Arcignite</p>
    </div>
  );
}
