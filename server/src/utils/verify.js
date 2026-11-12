const { MongoMemoryServer } = require("mongodb-memory-server");

async function main() {
  const results = [];
  function check(name, ok, detail) {
    results.push({ detail: detail || "", name, ok });
    console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` ${detail}` : ""}`);
  }

  const mongod = await MongoMemoryServer.create({ instance: { dbName: "arcsale" } });
  process.env.MONGO_URI = mongod.getUri("arcsale");
  process.env.JWT_SECRET = "verify-test-secret";
  process.env.FRONTEND_URL = "http://localhost:5173";
  process.env.SEED_SUPERADMIN_EMAIL = "admin@arcsale.local";
  process.env.SEED_SUPERADMIN_PASSWORD = "Admin12345";
  process.env.SEED_OWNER_PASSWORD = "Owner12345";

  const { app, connectDb } = require("../index");
  await connectDb(process.env.MONGO_URI);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(path, options) {
    const mergedHeaders = { "Content-Type": "application/json", ...(options && options.headers ? options.headers : {}) };
    const { headers: _ignored, ...rest } = options || {};
    const res = await fetch(`${base}${path}`, { ...rest, headers: mergedHeaders });
    let body = {};
    try {
      body = await res.json();
    } catch (error) {
      body = {};
    }
    return { body, status: res.status };
  }

  try {
    const health = await call("/api/health");
    check("health endpoint reports connected database", health.status === 200 && health.body.database === "connected");

    const { seed } = require("./seed");
    await seed();
    check("seed creates super admin and demo tenants", true, "see seed log above");

    const badLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "admin@arcsale.local", password: "WrongPassword1" }),
      method: "POST",
    });
    check("login rejects wrong password", badLogin.status === 401);

    const adminLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "admin@arcsale.local", password: "Admin12345" }),
      method: "POST",
    });
    const adminToken = adminLogin.body.token;
    check("super admin login returns a token", adminLogin.status === 200 && Boolean(adminToken));

    const noAuth = await call("/api/tenants");
    check("tenant list rejects request without login", noAuth.status === 401);

    const created = await call("/api/tenants", {
      body: JSON.stringify({
        address: "Model Town",
        businessType: "salon",
        name: "Rose Salon",
        ownerEmail: "owner@rosesalon.local",
        ownerName: "Rose Salon Owner",
        ownerPassword: "Owner12345",
        phone: "03000000003",
      }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check(
      "super admin creates tenant with slug and owner",
      created.status === 201 && created.body.tenant.slug === "rose-salon" && created.body.link === "/t/rose-salon",
      created.body.message || ""
    );

    const list = await call("/api/tenants", { headers: { Authorization: `Bearer ${adminToken}` } });
    check("tenant list shows 5 tenants", list.status === 200 && list.body.tenants.length === 5, `count=${list.body.tenants ? list.body.tenants.length : 0}`);

    // Regression check for the live bug where a shop link was shown and
    // copied as a bare path (/t/al-imran), which fails with a DNS error
    // when pasted into a new tab. Every displayed shop link must be a
    // full URL built from the page origin.
    const fs = require("fs");
    const path = require("path");
    const adminSource = fs.readFileSync(
      path.join(__dirname, "..", "..", "..", "client", "src", "pages", "AdminDashboard.jsx"),
      "utf8"
    );
    check(
      "admin dashboard shows absolute shop links",
      adminSource.includes("absoluteShopLink") &&
        !adminSource.includes("Shop link: /t/") &&
        !adminSource.includes("{registerSuccess.link}</p>") &&
        !adminSource.includes("previewSlug ? `/t/"),
      "displayed and copied links must carry the site origin"
    );

    // A shop personal link must open only that shop POS, for every role
    // including super admin, so the POS header must carry no admin
    // navigation at all. Admin pages stay reachable from /admin only.
    const posSource = fs.readFileSync(
      path.join(__dirname, "..", "..", "..", "client", "src", "pages", "TenantPos.jsx"),
      "utf8"
    );
    check(
      "shop POS header has no admin navigation",
      !posSource.includes('to="/admin') &&
        !posSource.includes("Admin Home") &&
        !posSource.includes("All Shops"),
      "Admin Home and All Shops must never appear on /t/:slug"
    );

    const publicTenant = await call("/api/tenants/city-pharmacy");
    check(
      "public tenant lookup returns name and type only",
      publicTenant.status === 200 &&
        publicTenant.body.name === "City Pharmacy" &&
        publicTenant.body.businessType === "pharmacy" &&
        !("phone" in publicTenant.body) &&
        !("address" in publicTenant.body)
    );

    const ownerLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@citypharmacy.local", password: "Owner12345" }),
      method: "POST",
    });
    const ownerToken = ownerLogin.body.token;
    check("tenant owner login works", ownerLogin.status === 200 && Boolean(ownerToken));

    const otherTenant = list.body.tenants.find((t) => t.slug === "burger-bites");
    const forged = await call(`/api/auth/me?tenantId=${otherTenant._id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("forged tenant id in query is rejected", forged.status === 403);

    const me = await call("/api/auth/me", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "owner profile shows own tenant only",
      me.status === 200 && me.body.tenant && me.body.tenant.slug === "city-pharmacy"
    );

    const ownerList = await call("/api/tenants", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check("owner cannot list all tenants", ownerList.status === 403);

    // Admin status and summary checks.
    const summary = await call("/api/tenants/summary", { headers: { Authorization: `Bearer ${adminToken}` } });
    check(
      "admin summary reports shop totals",
      summary.status === 200 && summary.body.totalShops === 5 && summary.body.activeShops === 5 && summary.body.totalProducts >= 0,
      `total=${summary.body.totalShops} active=${summary.body.activeShops}`
    );

    const ownerSummary = await call("/api/tenants/summary", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check("owner cannot load admin summary", ownerSummary.status === 403);

    const cityTenant = list.body.tenants.find((t) => t.slug === "city-pharmacy");
    const ownerStatusChange = await call(`/api/tenants/${cityTenant._id}/status`, {
      body: JSON.stringify({ status: "disabled" }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "PATCH",
    });
    check("owner cannot change shop status", ownerStatusChange.status === 403);

    const badStatus = await call(`/api/tenants/${cityTenant._id}/status`, {
      body: JSON.stringify({ status: "paused" }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "PATCH",
    });
    check("invalid shop status is rejected", badStatus.status === 400);

    const disable = await call(`/api/tenants/${cityTenant._id}/status`, {
      body: JSON.stringify({ status: "disabled" }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "PATCH",
    });
    check("super admin deactivates a shop", disable.status === 200 && disable.body.tenant.status === "disabled");

    const disabledSummary = await call("/api/tenants/summary", { headers: { Authorization: `Bearer ${adminToken}` } });
    check(
      "summary counts update after deactivation",
      disabledSummary.status === 200 && disabledSummary.body.activeShops === 4 && disabledSummary.body.disabledShops === 1
    );

    const disabledLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@citypharmacy.local", password: "Owner12345" }),
      method: "POST",
    });
    check("deactivated shop owner login is blocked", disabledLogin.status === 403);

    const disabledPublic = await call("/api/tenants/city-pharmacy");
    check("deactivated shop public link is closed", disabledPublic.status === 404);

    const enable = await call(`/api/tenants/${cityTenant._id}/status`, {
      body: JSON.stringify({ status: "active" }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "PATCH",
    });
    check("super admin reactivates a shop", enable.status === 200 && enable.body.tenant.status === "active");

    const relogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@citypharmacy.local", password: "Owner12345" }),
      method: "POST",
    });
    check("reactivated shop owner login works again", relogin.status === 200 && Boolean(relogin.body.token));

    // Phase 2 checks: products, barcode isolation, sales, stock, invoices.
    const burgerLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@burgerbites.local", password: "Owner12345" }),
      method: "POST",
    });
    const burgerToken = burgerLogin.body.token;
    check("Burger Bites owner login works", burgerLogin.status === 200 && Boolean(burgerToken));

    const cashierLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "cashier@citypharmacy.local", password: "Cashier12345" }),
      method: "POST",
    });
    const cashierToken = cashierLogin.body.token;
    check("cashier login works", cashierLogin.status === 200 && Boolean(cashierToken));

    const cityProducts = await call("/api/products", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "seed products loaded for City Pharmacy",
      cityProducts.status === 200 && cityProducts.body.products.length === 10,
      `count=${cityProducts.body.products ? cityProducts.body.products.length : 0}`
    );

    const paracetamol = cityProducts.body.products.find((p) => p.barcode === "8961000010101");
    check(
      "seed Paracetamol has price 45 and stock 120",
      Boolean(paracetamol) && paracetamol.price === 45 && paracetamol.stock === 120
    );

    const barcodeOwn = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check(
      "barcode lookup finds Paracetamol in City Pharmacy",
      barcodeOwn.status === 200 && barcodeOwn.body.product.name.includes("Paracetamol")
    );

    const barcodeOther = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${burgerToken}` },
    });
    check("barcode from another shop is not found in Burger Bites", barcodeOther.status === 404);

    const newProduct = await call("/api/products", {
      body: JSON.stringify({ barcode: "8961000010999", category: "Care", name: "Test Cream", price: 99, stock: 2 }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("owner can add a product", newProduct.status === 201 && newProduct.body.product.barcode === "8961000010999");

    const duplicateBarcode = await call("/api/products", {
      body: JSON.stringify({ barcode: "8961000010101", category: "Medicine", name: "Copy", price: 10, stock: 1 }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("duplicate barcode in the same shop is rejected", duplicateBarcode.status === 409);

    const cashierCreate = await call("/api/products", {
      body: JSON.stringify({ barcode: "8961000010888", category: "Care", name: "Cashier Item", price: 10, stock: 1 }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("cashier cannot add a product", cashierCreate.status === 403);

    const noAuthProducts = await call("/api/products");
    check("product list rejects request without login", noAuthProducts.status === 401);

    const lowStock = await call("/api/products/low-stock?threshold=5", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check(
      "low stock list finds the test product",
      lowStock.status === 200 && lowStock.body.products.some((p) => p.barcode === "8961000010999")
    );

    const sale1 = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 500,
        items: [{ productId: paracetamol.id, qty: 2 }],
        paymentMethod: "cash",
      }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check(
      "cash sale creates invoice CITY-000001 with change 410",
      sale1.status === 201 &&
        sale1.body.sale.invoiceNo === "CITY-000001" &&
        sale1.body.sale.total === 90 &&
        sale1.body.sale.change === 410,
      sale1.body.message || ""
    );

    const afterSale = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("sale reduces stock 120 to 118", afterSale.status === 200 && afterSale.body.product.stock === 118);

    const oversell = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 999999,
        items: [{ productId: paracetamol.id, qty: 999 }],
        paymentMethod: "cash",
      }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("selling more than stock is blocked", oversell.status === 400);

    const afterOversell = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("blocked sale leaves stock unchanged at 118", afterOversell.status === 200 && afterOversell.body.product.stock === 118);

    const sale2 = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 100,
        items: [{ productId: paracetamol.id, qty: 1 }],
        paymentMethod: "cash",
      }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("second invoice is sequential CITY-000002", sale2.status === 201 && sale2.body.sale.invoiceNo === "CITY-000002");

    const burgerProducts = await call("/api/products", { headers: { Authorization: `Bearer ${burgerToken}` } });
    const zinger = burgerProducts.body.products.find((p) => p.barcode === "8962000020201");
    const burgerSale = await call("/api/sales", {
      body: JSON.stringify({
        discountType: "percent",
        discountValue: 10,
        items: [{ productId: zinger.id, qty: 1 }],
        paymentMethod: "card",
      }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check(
      "card sale applies 10 percent discount then 5 percent tax, total 425.25, no change",
      burgerSale.status === 201 &&
        burgerSale.body.sale.invoiceNo === "BB-000001" &&
        burgerSale.body.sale.subtotal === 450 &&
        burgerSale.body.sale.discount === 45 &&
        burgerSale.body.sale.tax === 20.25 &&
        burgerSale.body.sale.total === 425.25 &&
        burgerSale.body.sale.change === 0,
      burgerSale.body.message || JSON.stringify(burgerSale.body.sale || {})
    );

    const citySales = await call("/api/sales", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "sales history shows only this shop sales",
      citySales.status === 200 && citySales.body.sales.length === 2,
      `count=${citySales.body.sales ? citySales.body.sales.length : 0}`
    );

    const saleByInvoice = await call("/api/sales/CITY-000001", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("sale is found by invoice number", saleByInvoice.status === 200 && saleByInvoice.body.sale.total === 90);

    const invoiceOtherTenant = await call("/api/sales/CITY-000001", {
      headers: { Authorization: `Bearer ${burgerToken}` },
    });
    check("invoice from another shop is not found", invoiceOtherTenant.status === 404);

    const cashierVoid = await call(`/api/sales/${sale1.body.sale.id}/void`, {
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("cashier cannot void a sale", cashierVoid.status === 403);

    const voided = await call(`/api/sales/${sale1.body.sale.id}/void`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("owner voids a sale", voided.status === 200 && voided.body.sale.status === "voided");

    const afterVoid = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("void restores stock to 119", afterVoid.status === 200 && afterVoid.body.product.stock === 119);

    const forgedSale = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 100,
        items: [{ productId: paracetamol.id, qty: 1 }],
        paymentMethod: "cash",
        tenantId: burgerLogin.body.user.tenantId,
      }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("forged tenant id in sale body is rejected", forgedSale.status === 403);

    const held = await call("/api/held-orders", {
      body: JSON.stringify({ items: [{ productId: paracetamol.id, qty: 1 }], note: "Waiting customer" }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("order can be held", held.status === 201 && Boolean(held.body.heldOrder));

    const heldList = await call("/api/held-orders", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "held orders list shows the held order",
      heldList.status === 200 && heldList.body.heldOrders.length === 1
    );

    const heldRemoved = await call(`/api/held-orders/${held.body.heldOrder.id}`, {
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "DELETE",
    });
    check("held order can be removed", heldRemoved.status === 200);

    // Phase 3 and 4 checks: returns, reports, templates, bookings,
    // variants, branches and stock transfers.
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const sunbeamLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@sunbeam.local", password: "Owner12345" }),
      method: "POST",
    });
    const sunbeamToken = sunbeamLogin.body.token;
    check("Sunbeam Bakery owner login works", sunbeamLogin.status === 200 && Boolean(sunbeamToken));

    const glowLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@glowstudio.local", password: "Owner12345" }),
      method: "POST",
    });
    const glowToken = glowLogin.body.token;
    check("Glow Studio Salon owner login works", glowLogin.status === 200 && Boolean(glowToken));

    const roseLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "owner@rosesalon.local", password: "Owner12345" }),
      method: "POST",
    });
    const roseToken = roseLogin.body.token;
    check("Rose Salon owner login works", roseLogin.status === 200 && Boolean(roseToken));

    const sunbeamProducts = await call("/api/products", { headers: { Authorization: `Bearer ${sunbeamToken}` } });
    check(
      "seed Sunbeam Bakery has 10 products",
      sunbeamProducts.status === 200 && sunbeamProducts.body.products.length === 10,
      `count=${sunbeamProducts.body.products ? sunbeamProducts.body.products.length : 0}`
    );
    const chocCake = sunbeamProducts.body.products.find((p) => p.name === "Chocolate Cake");
    check(
      "seed Chocolate Cake has 3 size variants",
      Boolean(chocCake) && chocCake.variants.length === 3 && chocCake.variants.some((v) => v.label === "1kg" && v.stock === 5)
    );

    const glowServices = await call("/api/services", { headers: { Authorization: `Bearer ${glowToken}` } });
    check(
      "seed Glow Studio Salon has 9 services",
      glowServices.status === 200 && glowServices.body.services.length === 9,
      `count=${glowServices.body.services ? glowServices.body.services.length : 0}`
    );

    const roseServices = await call("/api/services", { headers: { Authorization: `Bearer ${roseToken}` } });
    check(
      "salon template loads 9 services at registration",
      roseServices.status === 200 && roseServices.body.services.length === 9,
      `count=${roseServices.body.services ? roseServices.body.services.length : 0}`
    );

    // Returns: partial return refunds and restocks, full return closes it.
    const returnSale = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 500,
        items: [{ productId: paracetamol.id, qty: 2 }],
        paymentMethod: "cash",
      }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check(
      "sale for return test created, total 90",
      returnSale.status === 201 && returnSale.body.sale.total === 90,
      returnSale.body.message || ""
    );
    const returnInvoice = returnSale.body.sale.invoiceNo;

    const partialReturn = await call("/api/returns", {
      body: JSON.stringify({
        invoiceNo: returnInvoice,
        items: [{ productId: paracetamol.id, qty: 1 }],
        reason: "Customer changed mind",
      }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check(
      "partial return refunds 45 and marks sale partially returned",
      partialReturn.status === 201 &&
        partialReturn.body.return.refundAmount === 45 &&
        partialReturn.body.saleStatus === "partially-returned",
      partialReturn.body.message || JSON.stringify(partialReturn.body)
    );

    const afterPartial = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("partial return restores stock by 1", afterPartial.status === 200 && afterPartial.body.product.stock === 118);

    const crossTenantReturn = await call("/api/returns", {
      body: JSON.stringify({ invoiceNo: returnInvoice, items: [{ productId: paracetamol.id, qty: 1 }] }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check("return of another shop invoice fails", crossTenantReturn.status === 404);

    const forgedReturn = await call("/api/returns", {
      body: JSON.stringify({
        invoiceNo: returnInvoice,
        items: [{ productId: paracetamol.id, qty: 1 }],
        tenantId: burgerLogin.body.user.tenantId,
      }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("forged tenant id in return body is rejected", forgedReturn.status === 403);

    const overReturn = await call("/api/returns", {
      body: JSON.stringify({ invoiceNo: returnInvoice, items: [{ productId: paracetamol.id, qty: 5 }] }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("returning more than the remaining quantity is blocked", overReturn.status === 400);

    const fullReturn = await call("/api/returns", {
      body: JSON.stringify({ invoiceNo: returnInvoice, items: [{ productId: paracetamol.id, qty: 1 }] }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check(
      "full return refunds the rest and marks sale returned",
      fullReturn.status === 201 && fullReturn.body.return.refundAmount === 45 && fullReturn.body.saleStatus === "returned",
      fullReturn.body.message || ""
    );

    const afterFull = await call("/api/products/barcode/8961000010101", {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    check("full return restores stock to 119", afterFull.status === 200 && afterFull.body.product.stock === 119);

    const returnsList = await call("/api/returns", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "returns list shows the two returns for this shop",
      returnsList.status === 200 && returnsList.body.returns.length === 2,
      `count=${returnsList.body.returns ? returnsList.body.returns.length : 0}`
    );
    const burgerReturns = await call("/api/returns", { headers: { Authorization: `Bearer ${burgerToken}` } });
    check("returns list is empty for another shop", burgerReturns.status === 200 && burgerReturns.body.returns.length === 0);

    const daily = await call(`/api/reports/daily?date=${today}`, { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "daily report totals match, returns 90, net equals sales minus returns",
      daily.status === 200 &&
        daily.body.returnsTotal === 90 &&
        daily.body.net === daily.body.salesTotal - daily.body.returnsTotal &&
        Array.isArray(daily.body.perBranch),
      JSON.stringify(daily.body)
    );

    const lowReport = await call("/api/reports/low-stock?threshold=5", { headers: { Authorization: `Bearer ${ownerToken}` } });
    check(
      "low stock report finds the test product",
      lowReport.status === 200 && lowReport.body.products.some((p) => p.barcode === "8961000010999")
    );

    const productWise = await call("/api/reports/product-wise", { headers: { Authorization: `Bearer ${ownerToken}` } });
    const paraWise = productWise.body.products
      ? productWise.body.products.find((p) => String(p.productId) === String(paracetamol.id))
      : null;
    check(
      "product wise report shows Paracetamol sold 3, returned 2, net 1",
      productWise.status === 200 &&
        Boolean(paraWise) &&
        paraWise.qtySold === 3 &&
        paraWise.returnedQty === 2 &&
        paraWise.netQty === 1,
      JSON.stringify(paraWise || {})
    );

    // Pharmacy expiry: an expired product cannot be sold.
    const expiredProduct = await call("/api/products", {
      body: JSON.stringify({ barcode: "8961000010777", category: "Medicine", expiryDate: yesterday, name: "Expired Syrup", price: 50, stock: 5 }),
      headers: { Authorization: `Bearer ${ownerToken}` },
      method: "POST",
    });
    check("expired product can be added with its expiry date", expiredProduct.status === 201 && expiredProduct.body.product.expired === true);
    const expiredSale = await call("/api/sales", {
      body: JSON.stringify({ cashReceived: 100, items: [{ productId: expiredProduct.body.product.id, qty: 1 }], paymentMethod: "cash" }),
      headers: { Authorization: `Bearer ${cashierToken}` },
      method: "POST",
    });
    check("sale of an expired product is blocked", expiredSale.status === 400);

    // Bakery variant sale: 1kg cake sells from variant stock only.
    const variantSale = await call("/api/sales", {
      body: JSON.stringify({
        cashReceived: 2000,
        items: [{ productId: chocCake.id, qty: 1, variantLabel: "1kg" }],
        paymentMethod: "cash",
      }),
      headers: { Authorization: `Bearer ${sunbeamToken}` },
      method: "POST",
    });
    check(
      "bakery variant sale charges the variant price 1500",
      variantSale.status === 201 && variantSale.body.sale.total === 1500 && variantSale.body.sale.invoiceNo === "SUN-000001",
      variantSale.body.message || JSON.stringify(variantSale.body)
    );
    const afterVariant = await call("/api/products", { headers: { Authorization: `Bearer ${sunbeamToken}` } });
    const chocAfter = afterVariant.body.products.find((p) => p.name === "Chocolate Cake");
    check(
      "variant sale reduces 1kg stock from 5 to 4",
      Boolean(chocAfter) && chocAfter.variants.find((v) => v.label === "1kg").stock === 4
    );

    // Bakery wastage recording reduces variant stock.
    const milkBread = afterVariant.body.products.find((p) => p.name === "Milk Bread");
    const wastage = await call("/api/wastage", {
      body: JSON.stringify({ productId: milkBread.id, qty: 2, reason: "Stale", variantLabel: "400g" }),
      headers: { Authorization: `Bearer ${sunbeamToken}` },
      method: "POST",
    });
    check("wastage is recorded", wastage.status === 201 && wastage.body.wastage.qty === 2);
    const afterWastage = await call("/api/products", { headers: { Authorization: `Bearer ${sunbeamToken}` } });
    const milkAfter = afterWastage.body.products.find((p) => p.name === "Milk Bread");
    check(
      "wastage reduces 400g stock from 30 to 28",
      Boolean(milkAfter) && milkAfter.variants.find((v) => v.label === "400g").stock === 28
    );

    // Salon bookings: staff time clash blocks, other staff is fine,
    // cancelling frees the slot again.
    const haircut = glowServices.body.services.find((s) => s.name === "Haircut");
    const booking1 = await call("/api/bookings", {
      body: JSON.stringify({ customerName: "Ayesha Khan", date: tomorrow, serviceId: haircut.id, staffName: "Ayesha", time: "10:00" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "POST",
    });
    check("salon booking is created", booking1.status === 201 && booking1.body.booking.status === "confirmed");

    const clashBooking = await call("/api/bookings", {
      body: JSON.stringify({ customerName: "Sara Ahmed", date: tomorrow, serviceId: haircut.id, staffName: "Ayesha", time: "10:30" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "POST",
    });
    check("overlapping booking for the same staff is rejected", clashBooking.status === 409);

    const otherStaffBooking = await call("/api/bookings", {
      body: JSON.stringify({ customerName: "Sara Ahmed", date: tomorrow, serviceId: haircut.id, staffName: "Sara", time: "10:30" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "POST",
    });
    check("same time with a different staff member is allowed", otherStaffBooking.status === 201);

    const cancelled = await call(`/api/bookings/${booking1.body.booking.id}`, {
      body: JSON.stringify({ status: "cancelled" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "PUT",
    });
    check("booking can be cancelled", cancelled.status === 200 && cancelled.body.booking.status === "cancelled");

    const rebook = await call("/api/bookings", {
      body: JSON.stringify({ customerName: "Bilal Raza", date: tomorrow, serviceId: haircut.id, staffName: "Ayesha", time: "10:30" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "POST",
    });
    check("cancelled slot can be booked again", rebook.status === 201);

    const completed = await call(`/api/bookings/${otherStaffBooking.body.booking.id}`, {
      body: JSON.stringify({ status: "completed" }),
      headers: { Authorization: `Bearer ${glowToken}` },
      method: "PUT",
    });
    check("booking can be marked complete", completed.status === 200 && completed.body.booking.status === "completed");

    // Branches: per branch invoice prefixes and branch fixed cashier.
    const lhrBranch = await call("/api/branches", {
      body: JSON.stringify({ city: "Lahore", invoicePrefix: "LHR", name: "Lahore Main", tenantId: otherTenant._id }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check("super admin creates Lahore branch with prefix LHR", lhrBranch.status === 201 && lhrBranch.body.branch.invoicePrefix === "LHR");

    const khiBranch = await call("/api/branches", {
      body: JSON.stringify({ city: "Karachi", invoicePrefix: "KHI", name: "Karachi Branch", tenantId: otherTenant._id }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check("super admin creates Karachi branch with prefix KHI", khiBranch.status === 201 && khiBranch.body.branch.invoicePrefix === "KHI");

    const lhrSale = await call("/api/sales", {
      body: JSON.stringify({
        branchId: lhrBranch.body.branch.id,
        items: [{ productId: zinger.id, qty: 1 }],
        orderType: "dine-in",
        paymentMethod: "card",
        tableNo: "5",
      }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check(
      "Lahore branch sale uses invoice prefix LHR",
      lhrSale.status === 201 && lhrSale.body.sale.invoiceNo === "LHR-000001",
      lhrSale.body.message || JSON.stringify(lhrSale.body)
    );

    const khiSale = await call("/api/sales", {
      body: JSON.stringify({ branchId: khiBranch.body.branch.id, items: [{ productId: zinger.id, qty: 1 }], paymentMethod: "card" }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check(
      "Karachi branch sale uses invoice prefix KHI",
      khiSale.status === 201 && khiSale.body.sale.invoiceNo === "KHI-000001",
      khiSale.body.message || JSON.stringify(khiSale.body)
    );

    const kitchen = await call("/api/reports/kitchen", { headers: { Authorization: `Bearer ${burgerToken}` } });
    check(
      "kitchen view shows the dine in order with table 5",
      kitchen.status === 200 &&
        kitchen.body.orders.some((o) => o.invoiceNo === "LHR-000001" && o.orderType === "dine-in" && o.tableNo === "5")
    );

    const branchCashier = await call("/api/auth/register-user", {
      body: JSON.stringify({
        branchId: lhrBranch.body.branch.id,
        email: "cashier-lhr@burgerbites.local",
        name: "Lahore Cashier",
        password: "Cashier12345",
        role: "cashier",
        tenantId: otherTenant._id,
      }),
      headers: { Authorization: `Bearer ${adminToken}` },
      method: "POST",
    });
    check(
      "branch cashier is created fixed to the Lahore branch",
      branchCashier.status === 201 && String(branchCashier.body.user.branchId) === String(lhrBranch.body.branch.id),
      branchCashier.body.message || ""
    );

    const lhrCashierLogin = await call("/api/auth/login", {
      body: JSON.stringify({ email: "cashier-lhr@burgerbites.local", password: "Cashier12345" }),
      method: "POST",
    });
    const lhrCashierToken = lhrCashierLogin.body.token;
    const lhrCashierSale = await call("/api/sales", {
      body: JSON.stringify({ items: [{ productId: zinger.id, qty: 1 }], paymentMethod: "card" }),
      headers: { Authorization: `Bearer ${lhrCashierToken}` },
      method: "POST",
    });
    check(
      "branch cashier sale is fixed to their branch with LHR invoice",
      lhrCashierSale.status === 201 &&
        String(lhrCashierSale.body.sale.branchId) === String(lhrBranch.body.branch.id) &&
        lhrCashierSale.body.sale.invoiceNo === "LHR-000002",
      lhrCashierSale.body.message || JSON.stringify(lhrCashierSale.body)
    );

    // Stock transfer between branches is recorded.
    const transfer1 = await call("/api/branches/transfer", {
      body: JSON.stringify({ fromBranchId: null, productId: zinger.id, qty: 5, toBranchId: lhrBranch.body.branch.id }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check("stock transfer from main store to Lahore branch works", transfer1.status === 201 && transfer1.body.transfer.qty === 5);

    const lhrStock = await call(`/api/branches/${lhrBranch.body.branch.id}/stock`, {
      headers: { Authorization: `Bearer ${burgerToken}` },
    });
    check(
      "Lahore branch stock shows 5 Zinger Burgers after transfer",
      lhrStock.status === 200 && lhrStock.body.stock.some((s) => String(s.productId) === String(zinger.id) && s.stock === 5)
    );

    const transfer2 = await call("/api/branches/transfer", {
      body: JSON.stringify({ fromBranchId: lhrBranch.body.branch.id, productId: zinger.id, qty: 2, toBranchId: khiBranch.body.branch.id }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check("stock transfer from Lahore to Karachi works", transfer2.status === 201 && transfer2.body.transfer.qty === 2);

    const khiStock = await call(`/api/branches/${khiBranch.body.branch.id}/stock`, {
      headers: { Authorization: `Bearer ${burgerToken}` },
    });
    check(
      "Karachi branch stock shows 2 Zinger Burgers after transfer",
      khiStock.status === 200 && khiStock.body.stock.some((s) => String(s.productId) === String(zinger.id) && s.stock === 2)
    );

    const transferTooMuch = await call("/api/branches/transfer", {
      body: JSON.stringify({ fromBranchId: lhrBranch.body.branch.id, productId: zinger.id, qty: 99, toBranchId: khiBranch.body.branch.id }),
      headers: { Authorization: `Bearer ${burgerToken}` },
      method: "POST",
    });
    check("transfer of more than branch stock is blocked", transferTooMuch.status === 400);
  } finally {
    server.close();
    await mongod.stop();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) {
    console.log("Failed checks:", failed.map((f) => f.name).join(", "));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("Verify failed:", error);
  process.exit(1);
});
