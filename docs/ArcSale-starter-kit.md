# ArcSale build starter kit — MongoDB / MERN

Updated 2026-11-06 (Fri evening) for Faiq Imran / Arcignite Solutions.
Replaces the earlier PostgreSQL draft: Faiq has now decided the stack,
the name and the 4 launch businesses, and the accounts are created.
Do NOT use the old PostgreSQL schema — it is superseded.

## Decisions already made (2026-11-06)

- **Name:** ArcSale — tagline "Sell Faster. Manage Smarter."
- **Stack:** MERN — React + Vite + Tailwind (frontend), Node.js + Express
  (backend), MongoDB + Mongoose, JWT + bcrypt, Multer for logo upload,
  USB barcode scanner + camera, 80mm thermal receipt printer.
- **Database:** MongoDB Atlas, database `arcsale` (not PostgreSQL).
- **Launch businesses (all 4):** Pharmacy, Bakery / Mart, Fast Food,
  Salon (with booking). This supersedes the earlier pending
  Grocery-or-Retail choice.
- **Model:** one shared database, tenant isolation. Hierarchy:
  Super Admin > Tenant (client) > Branch > Staff. A branch is inside
  its tenant, never a separate tenant.
- **Files on Faiq's laptop:** `D:\ArcSale\` — client, server, docs and
  the git repo all inside that one folder.

## Accounts already created (2026-11-06) — nothing to redo

- **GitHub:** username `arcsale`, email `eazyserver8@gmail.com`,
  verified and signed in. Repo: https://github.com/arcsale/arcsale —
  private, main branch, 1 initial commit, README + Node .gitignore.
  No payment made.
- **MongoDB Atlas:** email `eazyserver8@gmail.com`, org Arcignite
  Solutions, email MFA on. Cluster `ArcSale` — ACTIVE, free M0,
  MongoDB 8.0.37, region Oregon (us-west-2). Database `arcsale` with
  first collection `products`. Database user `eazyserver8_db_user`,
  network access 0.0.0.0/0. No payment made.

## One blocker before the app can connect — do not guess it

The database-user password was shown on screen during Atlas setup and
was NOT saved in chat or memory. Before `MONGO_URI` can be completed,
reset that password in Atlas under Database Access, then put the new
password in the local `.env` only — never in chat, never committed to git.
No code is pushed to the repo until Faiq says so (his rule: ask before
every action — no account, change, delete or payment without asking).

## .env.example (copy to .env, fill in locally)

```
MONGO_URI=mongodb+srv://eazyserver8_db_user:<reset-password>@<cluster-host>/arcsale
JWT_SECRET=<generate-a-long-random-secret>
FRONTEND_URL=http://localhost:5173
PORT=5000
```

Nothing hard-coded: domain, database URL and secrets live only in `.env`,
so the testing build becomes production by changing config only.

## Folder structure (mirrors D:\ArcSale)

```
ArcSale/
  client/        React frontend — src/pages: Login, POS, Products, Sales, Returns, Bookings, Settings
  server/        Node + Express backend
    src/models/      tenants, branches, users, products, sales, returns, bookings, services
    src/routes/      auth, tenants, branches, products, sales, returns, bookings
    src/middleware/  auth, tenant check, branch check
    src/utils/
  docs/
  .env.example
  docker-compose.yml (optional, later)
```

## MongoDB collections (Mongoose) — build this first

Rules baked in: every business document carries `tenantId`; sales,
stock and users also carry `branchId`. Every query must filter on both.
Invoice numbers are per branch (e.g. `LHR-0001`, `KHI-0001`), so a
return lookup by invoice number finds the right branch's sale only.
Barcode is unique per tenant (`tenantId + barcode`), not globally.

- **tenants:** `_id, name, slug, businessType, domain, logo, address,
  phone, status, createdAt` — businessType: `pharmacy, bakery, mart,
  fastfood, salon`
- **branches:** `_id, tenantId, name, city, address, phone, isActive`
- **users:** `_id, tenantId, branchId, name, email, password, role` —
  role: `superadmin, owner, branchManager, cashier`
- **products:** `_id, tenantId, name, barcode, price, cost, stock,
  category, expiryDate, batchNo, unit, variants, isActive` — unit
  `pc | kg`; variants for bakery/mart sizes (e.g. cake 500g / 1kg / 2kg,
  rice 1kg / 5kg) with per-size price and stock; expiry/batch on
  pharmacy and fresh bakery items
- **sales:** `_id, tenantId, branchId, invoiceNo, items, subtotal,
  discount, tax, total, paymentMethod, cashReceived, change,
  cashierId, status, createdAt` — invoiceNo unique per branch
- **returns:** `_id, tenantId, branchId, saleId, invoiceNo, items,
  refundAmount, reason, createdAt`
- **services** (salon): `_id, tenantId, name, price, durationMinutes`
- **bookings** (salon): `_id, tenantId, branchId, customerName,
  customerPhone, serviceId, staffId, date, timeSlot, status` —
  status: `booked, confirmed, completed, cancelled, no_show`;
  a staff time clash blocks the booking

**Indexes:** `tenantId` on every collection; `tenantId + barcode`
unique on products; `tenantId + branchId + invoiceNo` unique on sales.
Auth middleware: JWT check first, then `tenantId` (and `branchId`)
taken from the token — a user must never be able to send another
tenant's id and see its data.

**Stock:** product name and price are shared per tenant (one catalog);
stock is per branch (Lahore Panadol 100, Karachi 50, Islamabad 0 =
no sale, low-stock alert). Branch-to-branch movement is a recorded
Stock Transfer, never a silent edit.

**Who sees what:** Owner sees all branches and the combined report;
Branch Manager sees only their branch; Cashier sells only on their
branch, which is selected at login.

## Roadmap — phase by phase (6–8 weeks for a small team)

- **Phase 0 — Setup, 2 days:** repo + `.env` + local run (done in
  part: repo and Atlas cluster already exist). Reset the DB password,
  connect, confirm the `arcsale` database answers.
- **Phase 1 — Tenant + Auth, 1 week:** Super Admin registers a shop
  (link/slug), owner + cashier login, tenant/branch middleware.
  Do not rush this phase.
- **Phase 2 — Core POS, 2 weeks:** products, barcode scan, search,
  cart, discount, tax, cash/card + change, stock falls on sale,
  receipt with tenant branding on top.
- **Phase 3 — Returns + Reports, 1 week:** find sale by invoice
  number, return, stock back, daily sales, low-stock alert.
- **Phase 4 — 4 Business Templates, 1 week:** Pharmacy (expiry,
  batch); Bakery/Mart (kg/piece, variants, fast sale); Fast Food
  (dine-in, takeaway, delivery, table, kitchen order, add-ons);
  Salon (services, staff, booking slots, advance). Selecting a
  business type brings its own fields and categories.
- **Phase 5 — Testing, 1 week:** two shops selling at once, check
  no data mixes; real scanner/printer/return tests; pilot with
  2–3 real shops.
- **Phase 6 — Deployment, 2 days:** domain (`arcsale.pk` or
  `sale.arcignite.com` — availability not yet checked), VPS +
  Nginx + PM2 + free SSL; change only `MONGO_URI` and
  `FRONTEND_URL` in `.env`.

## API — short list (auth + tenant/branch check on every route)

```
POST /api/auth/login
POST /api/tenants
GET  /api/products?tenantId=...&branchId=...
POST /api/products
POST /api/sales
GET  /api/sales/:invoiceNo
POST /api/returns
POST /api/bookings
GET  /api/reports/daily
```

## Seed data for testing (copy the demo)

- Tenant 1: City Pharmacy — slug `city-pharmacy`, type `pharmacy`,
  prefix `CITY`, product Paracetamol, barcode `8961000010101`.
- Tenant 2: Burger Bites — slug `burger-bites`, type `fast_food`,
  prefix `BB`, tax 5, product Zinger Burger.
- Tenant 3: Sunbeam Bakery and Mart — size/weight variants, expiry/batch.
- Tenant 4: Glow Studio Salon — services with durations + Bookings tab.
- Test that must pass: scan `8961000010101` in Burger Bites — it must
  NOT be found. The same barcode in City Pharmacy must add Paracetamol.

## First tasks (Week 1, in this order)

1. Reset the Atlas database-user password; complete `.env`; verify
   the app connects to the `arcsale` database.
2. Mongoose models + indexes above; seed the 4 test tenants.
3. Tenant registration (Super Admin): new shop gets slug + link +
   empty catalog + owner login.
4. Login with roles: superadmin / owner / branch manager / cashier,
   branch selected at login.
5. Core sale flow only: search/barcode → cart → discount/tax →
   cash/card + change → receipt → stock decreases automatically.
6. Invoice: tenant branding on top, mandatory "Powered by Arcignite"
   at the bottom, per-branch invoice number, returns by invoice
   number (same tenant + branch only).
7. Test with two shops selling at the same time — check no data mixes.
   Then offer 2–3 real shops a free pilot.

## Design rules already decided — do not re-litigate

- Whole background off-white, no black background or dark mode;
  buttons attractive, eye-friendly colours for long shifts.
- Font: Book Antiqua (classic) throughout, including receipts.
- "Powered by Arcignite" on every invoice is mandatory, not optional;
  tenant branding goes at the top; every invoice has a unique
  serial/identity number so returns are easy to find.
- No AI language or AI mentions inside the software; no unnecessary
  quotes, brackets or dashes in UI text — professional developer standard.
- Demo caveat carried over: product names already saved in the demo may
  still contain brackets; in the real build, seed clean names from the
  start.

## Still open — not decided here

- Pricing: monthly subscription vs one-time payment (extra branch =
  small extra fee is the usual model).
- Domain: `arcsale.pk` vs `sale.arcignite.com` — availability not checked.
- Branch feature and the MongoDB production roadmap were NOT in the
  demo update — they are this build, starting now.
