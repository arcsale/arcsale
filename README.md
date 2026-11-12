# ArcSale

Sell Faster. Manage Smarter.

ArcSale is the multi tenant point of sale software from Arcignite Solutions.
One shared database serves every shop. Each shop gets its own link and
sees only its own data.

Launch businesses: Pharmacy, Bakery and Mart, Fast Food, Salon with booking.

## What is built so far

Phase 0: project setup, Express server, MongoDB connection, health check.
Phase 1: Tenant and Auth. Super Admin registers shops, owner and cashier
login, tenant isolation enforced on every request.

Phase 2: Core POS. Products with barcode, expiry and batch; barcode scan
by typed input, USB scanner or camera; cart with discount and tax; cash
and card payment with change; stock drops on sale and overselling is
blocked; hold and resume orders; sales history with void; receipt with
tenant branding on top, unique invoice number per shop and branch, and
the mandatory line Powered by Arcignite at the bottom.

Phase 3: Returns and reports. A sale is found by invoice number and
returned in part or in full. The refund comes from the amount actually
paid, discount and tax included, stock is restored, and the sale moves
to partially returned or returned. Reports cover daily sales with
returns and net, per branch totals, low stock including variants, and
product wise sales with returned quantities taken off.

Phase 4: Four business templates and branches. Each business type
loads its own starter catalog at registration: pharmacy with medicine
categories, expiry and batch; bakery and mart with size and weight
variants, expiry and batch on fresh items, and wastage recording; fast
food with dine in, takeaway and delivery, table numbers, a kitchen
view and add ons; salon with services, bookings that block staff time
clashes, and walk in billing with product sales. Branches have their
own invoice prefix, for example LHR-0001 and KHI-0001, their own stock,
and stock transfers between branches are recorded. A cashier can be
fixed to one branch.

Not yet built: deployment to the main domain. One click Railway
deployment is ready, see docs/RAILWAY_DEPLOY.md. The Atlas live
connection still needs the database user password reset in Atlas under
Database Access, because the generated password from setup was not saved
anywhere.

## Project structure

```
ArcSale
  client     React plus Vite plus Tailwind frontend
  server     Node plus Express plus Mongoose backend
  docs       Notes and starter kit
```

## Setup

1. Copy the example environment file and fill in your own values.
   Never commit the real `.env` file.

```
cp .env.example .env
```

2. Install dependencies and start the backend.

```
cd server
npm install
npm run dev
```

The server runs on port 5000 by default. Health check:

```
curl http://localhost:5000/api/health
```

3. Seed the demo data. This creates one super admin and four demo
   tenants, City Pharmacy, Burger Bites, Sunbeam Bakery and Mart, and
   Glow Studio Salon, each with an owner login. Seed passwords come from
   environment variables. If you do not set them, the defaults below are
   used for local testing only. Change them before any real use.

```
SEED_SUPERADMIN_EMAIL=admin@arcsale.local
SEED_SUPERADMIN_PASSWORD=Admin12345
SEED_OWNER_PASSWORD=Owner12345
npm run seed
```

Seed logins after seeding:

- Super admin: admin@arcsale.local with the seed super admin password
- City Pharmacy owner: owner@citypharmacy.local with the seed owner password
- City Pharmacy cashier: cashier@citypharmacy.local with the seed cashier password (Cashier12345 by default, local testing only)
- Burger Bites owner: owner@burgerbites.local with the seed owner password
- Sunbeam Bakery and Mart owner: owner@sunbeam.local with the seed owner password
- Glow Studio Salon owner: owner@glowstudio.local with the seed owner password

Seed products: City Pharmacy has 10 products, including Paracetamol 500mg
at Rs 45 with barcode 8961000010101. Burger Bites has 9 products,
including Zinger Burger at Rs 450 with barcode 8962000020201, and a
5 percent tax rate. Sunbeam Bakery and Mart has 10 products, including
Chocolate Cake in 500g, 1kg and 2kg variants and Milk Bread in 400g and
800g variants. Glow Studio Salon has 9 services, including Haircut at
Rs 1500 for 45 minutes and Bridal Makeup at Rs 15000 for 180 minutes.
City Pharmacy also has two seed branches, Lahore Main with invoice
prefix LHR and Karachi Branch with invoice prefix KHI.

4. Start the frontend in a second terminal.

```
cd client
npm install
npm run dev
```

The frontend runs on http://localhost:5173 by default.

## Deployment on Railway

One Railway service serves the API and the built frontend from a
single URL. The repo already contains a `Dockerfile` and `railway.json`
for this. Full steps, variables, and the one off seed command are in
docs/RAILWAY_DEPLOY.md.

## Configuration

All configuration lives in `.env`. Nothing is hard coded. To move from
local testing to Atlas, change only `MONGO_URI` in `.env` to the Atlas
connection string. The Atlas database user password must be reset in
Atlas under Database Access first, because the generated password from
setup was not saved anywhere.

| Variable      | Meaning                                  |
| ------------- | ---------------------------------------- |
| MONGO_URI     | MongoDB connection string                |
| JWT_SECRET    | Long random secret used to sign tokens   |
| NODE_ENV      | Set to `production` on Railway           |
| FRONTEND_URL  | Frontend origin allowed by CORS          |
| PORT          | Backend port, default 5000               |

## API

| Method | Route                    | Access      | Purpose                       |
| ------ | ------------------------ | ----------- | ----------------------------- |
| GET    | /api/health              | Public      | Server and database status    |
| POST   | /api/auth/login          | Public      | Login, returns a JWT          |
| GET    | /api/auth/me             | Logged in   | Own profile, tenant isolation enforced |
| POST   | /api/auth/register-owner | Super admin | Create an owner for a tenant  |
| POST   | /api/auth/register-user    | Super admin, owner | Create staff, cashier can be fixed to a branch |
| POST   | /api/tenants             | Super admin | Create tenant plus owner, template catalog loads |
| GET    | /api/tenants             | Super admin | List tenants                  |
| GET    | /api/tenants/me          | Owner, cashier | Own shop details for the sale screen |
| GET    | /api/tenants/:slug       | Public      | Tenant name, logo, type only  |
| GET    | /api/branches            | Super admin, owner, cashier | List branches for a shop |
| POST   | /api/branches            | Super admin, owner | Create a branch with invoice prefix |
| GET    | /api/branches/:id        | Super admin, owner, cashier | One branch |
| GET    | /api/branches/:id/stock  | Super admin, owner, cashier | Stock held at a branch |
| POST   | /api/branches/transfer   | Owner       | Transfer stock between branches, recorded |
| GET    | /api/branches/transfers/list | Super admin, owner | Transfer history |
| GET    | /api/products            | Owner, cashier | List this shop products    |
| GET    | /api/products/barcode/:barcode | Owner, cashier | Find product by barcode in this shop |
| GET    | /api/products/low-stock  | Owner, cashier | Low stock list for this shop |
| POST   | /api/products            | Owner       | Add a product, with variants and add ons |
| PUT    | /api/products/:id        | Owner       | Update a product              |
| DELETE | /api/products/:id        | Owner       | Remove a product from sale    |
| GET    | /api/services            | Owner, cashier | List salon services        |
| POST   | /api/services            | Owner       | Add a service with price and duration |
| PUT    | /api/services/:id        | Owner       | Update a service              |
| GET    | /api/bookings            | Owner, cashier | List bookings for this shop |
| POST   | /api/bookings            | Owner, cashier | Create a booking, staff clash is rejected |
| PUT    | /api/bookings/:id        | Owner       | Change booking status         |
| POST   | /api/sales               | Owner, cashier | Create a sale, stock drops, expired items blocked |
| GET    | /api/sales               | Owner, cashier | Sales history for this shop |
| GET    | /api/sales/:invoiceNo    | Owner, cashier | Find a sale by invoice number |
| POST   | /api/sales/:id/void      | Owner       | Void a sale, stock restored   |
| POST   | /api/returns             | Owner, cashier | Return items from a sale by invoice number |
| GET    | /api/returns             | Owner, cashier | Returns for this shop       |
| GET    | /api/reports/daily       | Owner, cashier | Daily sales, returns, net, per branch |
| GET    | /api/reports/low-stock   | Owner, cashier | Low stock report, including variants |
| GET    | /api/reports/product-wise | Owner, cashier | Product wise sales with returns taken off |
| GET    | /api/reports/kitchen     | Owner, cashier | Kitchen view of today orders |
| GET    | /api/wastage             | Owner, cashier | Wastage records for this shop |
| POST   | /api/wastage             | Owner       | Record wastage, stock reduced |
| GET    | /api/held-orders         | Owner, cashier | Held orders for this shop   |
| POST   | /api/held-orders         | Owner, cashier | Hold the current cart       |
| DELETE | /api/held-orders/:id     | Owner, cashier | Remove a held order        |

Invoice numbers are generated per shop and branch from the shop invoice
prefix, for example CITY-000001 for City Pharmacy and BB-000001 for
Burger Bites, or from a branch prefix, for example LHR-000001 for the
Lahore branch and KHI-000001 for the Karachi branch. Tax is charged on
the amount after discount, at the shop tax rate. A return refunds the
amount actually paid for the returned items, with the discount and tax
share taken off proportionally. An expired product cannot be sold; the
sale is blocked and the product is marked expired on the sale screen.

Tenant isolation rule: the tenant id always comes from the JWT. A
request that sends a different tenant id in the body or query is
rejected. A user can never read or change another tenant data.

## Design

Whole background is off white. Buttons use eye friendly teal and green
so long shifts do not tire the user. Font is Book Antiqua throughout.
Every receipt shows the tenant branding at the top and the line
Powered by Arcignite at the bottom. That line is mandatory.

## License

Private software of Arcignite Solutions. Not for public use.
