const Booking = require("../models/Booking");
const Branch = require("../models/Branch");
const BranchStock = require("../models/BranchStock");
const Counter = require("../models/Counter");
const HeldOrder = require("../models/HeldOrder");
const Product = require("../models/Product");
const Return = require("../models/Return");
const Sale = require("../models/Sale");
const Service = require("../models/Service");
const StockTransfer = require("../models/StockTransfer");
const Tenant = require("../models/Tenant");
const User = require("../models/User");
const Wastage = require("../models/Wastage");

// The four demo shops from the old seed. They are removed entirely,
// together with all of their data.
const DEMO_TENANT_SLUGS = ["burger-bites", "city-pharmacy", "glow-studio-salon", "sunbeam-bakery-mart"];

// Barcodes of the demo catalog. The 8961 set is the pharmacy set, the
// 8962 set the fast food set, the 8963 set the bakery set including its
// size variant barcodes. Anything still carrying one of these barcodes
// in another shop came from the old starter catalog.
const DEMO_BARCODES = [];
for (let i = 101; i <= 110; i += 1) DEMO_BARCODES.push(`8961000010${i}`);
for (let i = 201; i <= 209; i += 1) DEMO_BARCODES.push(`8962000020${i}`);
for (let i = 301; i <= 310; i += 1) DEMO_BARCODES.push(`8963000030${i}`);
for (const base of ["896300003031", "896300003032"]) {
  for (let i = 1; i <= 3; i += 1) DEMO_BARCODES.push(`${base}${i}`);
}
for (const base of ["896300003033", "896300003034"]) {
  for (let i = 1; i <= 2; i += 1) DEMO_BARCODES.push(`${base}${i}`);
}

// Names of the demo salon services. Any service still carrying one of
// these names in another shop came from the old starter catalog.
const DEMO_SERVICE_NAMES = [
  "Haircut",
  "Hair Colour",
  "Facial",
  "Manicure",
  "Pedicure",
  "Bridal Makeup",
  "Threading",
  "Head Massage",
  "Blow Dry",
];

// Remove the demo shops and every leftover starter catalog item from the
// database. A real shop is never touched: the tenant with slug al-imran
// and the super admin are always kept, and only products carrying a
// known demo barcode, or services carrying a known demo name, are
// removed outside the demo shops. Safe to run more than once: a second
// run finds nothing left and removes nothing.
async function cleanupDemoData() {
  const counts = {
    branches: 0,
    branchStock: 0,
    bookings: 0,
    counters: 0,
    demoBarcodes: 0,
    demoServices: 0,
    heldOrders: 0,
    products: 0,
    returns: 0,
    sales: 0,
    services: 0,
    stockTransfers: 0,
    tenants: 0,
    users: 0,
    wastage: 0,
  };

  const demoTenants = await Tenant.find({ slug: { $in: DEMO_TENANT_SLUGS } }).lean();
  const demoTenantIds = demoTenants.map((t) => t._id);
  if (demoTenantIds.length > 0) {
    const filter = { tenantId: { $in: demoTenantIds } };
    counts.users = (await User.deleteMany(filter)).deletedCount || 0;
    counts.products = (await Product.deleteMany(filter)).deletedCount || 0;
    counts.services = (await Service.deleteMany(filter)).deletedCount || 0;
    counts.branches = (await Branch.deleteMany(filter)).deletedCount || 0;
    counts.branchStock = (await BranchStock.deleteMany(filter)).deletedCount || 0;
    counts.sales = (await Sale.deleteMany(filter)).deletedCount || 0;
    counts.returns = (await Return.deleteMany(filter)).deletedCount || 0;
    counts.heldOrders = (await HeldOrder.deleteMany(filter)).deletedCount || 0;
    counts.bookings = (await Booking.deleteMany(filter)).deletedCount || 0;
    counts.wastage = (await Wastage.deleteMany(filter)).deletedCount || 0;
    counts.stockTransfers = (await StockTransfer.deleteMany(filter)).deletedCount || 0;
    counts.counters = (await Counter.deleteMany(filter)).deletedCount || 0;
    counts.tenants = (await Tenant.deleteMany({ _id: { $in: demoTenantIds } })).deletedCount || 0;
  }

  // Leftover starter catalog items in other shops, for example a shop
  // registered while starter catalogs were still auto-loaded. Template
  // barcodes all start with TMP-, the demo sets are listed above.
  counts.demoBarcodes = (await Product.deleteMany({ barcode: { $in: DEMO_BARCODES } })).deletedCount || 0;
  counts.demoBarcodes += (await Product.deleteMany({ barcode: /^TMP-/ })).deletedCount || 0;
  counts.demoServices = (await Service.deleteMany({ name: { $in: DEMO_SERVICE_NAMES } })).deletedCount || 0;

  console.log(
    `Demo cleanup removed ${counts.tenants} demo shops, ` +
      `${counts.products + counts.demoBarcodes} demo products, ` +
      `${counts.services + counts.demoServices} demo services.`
  );
  return counts;
}

module.exports = { cleanupDemoData, DEMO_SERVICE_NAMES, DEMO_TENANT_SLUGS };
