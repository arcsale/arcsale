// Category lists for each business type, shown in the Add Product and
// Add Service forms so the owner picks a real category instead of typing
// free text. Matches the lists in server/src/utils/templates.js.
const CATEGORIES = {
  bakery: ["Cakes", "Breads", "Snacks", "Dairy"],
  fastfood: ["Burgers", "Sides", "Drinks"],
  mart: ["Grocery", "Dairy", "Snacks", "Household"],
  pharmacy: ["Medicine", "Equipment", "First Aid", "Care"],
  salon: ["Hair", "Skin", "Nails", "Makeup"],
};

// Fallback for any other business type.
const GENERIC_CATEGORIES = ["General", "Food", "Drinks", "Household"];

export function categoriesFor(businessType) {
  return CATEGORIES[businessType] || GENERIC_CATEGORIES;
}
