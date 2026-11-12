import { useEffect, useState } from "react";

// Category picker for the Add Product and Add Service forms. The owner
// picks one of the categories for their business type, or picks Other
// and types a custom category. The saved value is the picked category,
// or the typed text when Other is chosen.
export default function CategorySelect({ categories, onChange, value }) {
  const first = categories[0] || "General";
  const [choice, setChoice] = useState(value && categories.includes(value) ? value : value ? "Other" : first);

  useEffect(() => {
    if (!value) {
      setChoice(first);
      return;
    }
    setChoice(categories.includes(value) ? value : "Other");
  }, [value, categories, first]);

  function handleChoice(next) {
    setChoice(next);
    onChange(next === "Other" ? "" : next);
  }

  return (
    <>
      <select
        aria-label="Category"
        className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
        onChange={(e) => handleChoice(e.target.value)}
        value={choice}
      >
        {categories.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
        <option value="Other">Other</option>
      </select>
      {choice === "Other" ? (
        <input
          className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
          onChange={(e) => onChange(e.target.value)}
          placeholder="Custom category"
          required
          value={value || ""}
        />
      ) : null}
    </>
  );
}
