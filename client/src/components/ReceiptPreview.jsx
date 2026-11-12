export default function ReceiptPreview({ tenant }) {
  const name = tenant ? tenant.name : "Your Shop";
  const type = tenant ? tenant.businessType : "Shop";
  return (
    <div className="mx-auto w-full max-w-sm rounded-lg border border-stone-300 bg-white p-5 text-center shadow-sm">
      {tenant && tenant.logo ? (
        <img alt="Shop logo" className="mx-auto mb-2 h-12 w-12 object-contain" src={tenant.logo} />
      ) : null}
      <p className="text-xl font-bold text-ink">{name}</p>
      <p className="text-sm text-stone-600">{type}</p>
      <p className="mt-1 text-sm text-stone-600">Sample receipt</p>
      <hr className="my-3 border-dashed border-stone-300" />
      <div className="flex justify-between text-sm">
        <span>Sample item</span>
        <span>Rs 100</span>
      </div>
      <div className="flex justify-between text-sm font-bold">
        <span>Total</span>
        <span>Rs 100</span>
      </div>
      <hr className="my-3 border-dashed border-stone-300" />
      <p className="text-sm text-stone-600">Thank you for shopping with us</p>
      <p className="mt-2 text-sm font-bold text-teal">Powered by Arcignite</p>
    </div>
  );
}
