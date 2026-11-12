// Category lists for each launch business. New shops start empty, so
// these lists are only labels for the Add Product and Add Service forms,
// letting the owner pick a real category instead of typing free text.
// The lists match the categories already used by the demo shops.
const CATEGORIES = {
  bakery: ["Cakes", "Breads", "Snacks", "Dairy"],
  fastfood: ["Burgers", "Sides", "Drinks"],
  mart: ["Grocery", "Dairy", "Snacks", "Household"],
  pharmacy: ["Medicine", "Equipment", "First Aid", "Care"],
  salon: ["Hair", "Skin", "Nails", "Makeup"],
};

// Fallback for any other business type.
const GENERIC_CATEGORIES = ["General", "Food", "Drinks", "Household"];

function categoriesFor(businessType) {
  return CATEGORIES[businessType] || GENERIC_CATEGORIES;
}

module.exports = { CATEGORIES, GENERIC_CATEGORIES, categoriesFor };
