// Unit picker for the Add Product form. The owner picks one of the
// units for their business type, for example kg or liter in a mart,
// strip or bottle in a pharmacy. Defaults to piece.
export default function UnitSelect({ onChange, units, value }) {
  const list = units && units.length > 0 ? units : ["piece"];
  const current = list.includes(value) ? value : list[0];
  return (
    <select
      aria-label="Unit"
      className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
      onChange={(e) => onChange(e.target.value)}
      value={current}
    >
      {list.map((u) => (
        <option key={u} value={u}>
          {u}
        </option>
      ))}
    </select>
  );
}
