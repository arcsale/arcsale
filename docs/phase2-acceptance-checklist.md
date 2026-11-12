# ArcSale Phase 2 — acceptance checklist

Prepared 2026-11-08 for Faiq Imran. Phase 2 was approved on 2026-11-06 and
stored to start on his go-ahead.

Status 2026-11-08: Phase 2 is built in ~/workspace/arcsale/. Run
`npm run verify` in server to run the automated checks, and `npm run build`
in client to check the frontend build. Nothing has been pushed to GitHub.

Status 2026-11-08: Phase 3 (returns and reports) and Phase 4 (four
business templates and branches UI) are built in ~/workspace/arcsale/.
The verify suite in server covers Phase 1, 2, 3 and 4. Nothing has been
pushed to GitHub. Deployment is not built yet, and the Atlas live
connection still needs the database user password reset in Atlas under
Database Access.

Scope agreed 2026-11-06/07: products, barcode scan + search, cart, discount,
tax, cash/card payment with change, stock decreasing on sale, receipt.

## Must-pass checks

1. Products — tenant owner adds items, prices and stock; each product
   belongs to one tenant only.
2. Barcode isolation — barcode 8961000010101 is found in City Pharmacy
   and must NOT be found in Burger Bites (tenantId + barcode unique).
3. Barcode scan — USB scanner input finds the product instantly; camera
   scan also works where available.
4. Cart — add, change quantity, remove; totals update correctly.
5. Discount and tax — discount (amount or %) and tax apply in the right
   order and the receipt shows each line.
6. Payment — cash and card; cash shows change due; card needs no change.
7. Stock on sale — stock drops by the sold quantity, per branch, not
   per tenant; selling more than branch stock is blocked.
8. Receipt — tenant shop name, logo, address and phone at the top;
   unique invoice serial, numbered per branch (e.g. LHR-0001, KHI-0001);
   mandatory "Powered by Arcignite" at the bottom.
9. Returns-ready — invoice serial on the receipt is enough to find the
   sale again later (returns are Phase 3, but the serial must work now).

## Phase 3 and 4 checks (built 2026-11-08)

10. Returns — a sale is found by invoice number inside the shop only;
    a partial return refunds the paid amount for the returned items and
    restores stock; a full return marks the sale returned; returning
    more than the remaining quantity is blocked; another shop invoice
    is not found.
11. Reports — daily report shows sales total, items sold, returns and
    net, with a per branch breakdown; low stock report includes
    variants; product wise report shows quantity sold, returned and
    net per product.
12. Pharmacy — expired products are blocked from sale; expiry date and
    batch number are shown on the sale screen and in the product list.
13. Bakery and mart — size and weight variants have their own price and
    stock, and a variant sale reduces variant stock only; wastage
    recording reduces stock.
14. Fast food — dine in, takeaway and delivery order types with table
    number; kitchen view lists today orders; add ons add to the item
    price.
15. Salon — services have price and duration; a booking for a staff
    member at an overlapping time is rejected; a different staff member
    at the same time is allowed; cancelling frees the slot; booking
    statuses are Confirm, Complete, Cancel and No show.
16. Templates — a salon created at registration loads 9 starter
    services; the other business types load their own starter products.
17. Branches — a branch sale uses the branch invoice prefix, for
    example LHR-000001 and KHI-000001; a cashier fixed to a branch
    sells from that branch only; stock transfer between branches is
    recorded and branch stock is updated.

## Design rules (from Faiq, 2026-11-06)

- Whole background off-white, no black background; attractive,
  eye-friendly button colours for long use.
- Font: Book Antiqua.
- No AI language or AI mentions inside the software.
- No unnecessary quotes, brackets or dashes in UI text.

## Blockers / notes

- Atlas database-user password was not saved during setup; reset it in
  Atlas under Database Access before a live Atlas MONGO_URI can be used.
  Phase 2 testing can still start on local MongoDB.
- Phase 1 code is only in ~/workspace/arcsale/ and in the verified export
  ~/workspace/exports/ArcSale-Phase1.zip (67 KB, 42 files, checked
  2026-11-08). It is NOT yet on Faiq's laptop at D:\ArcSale and NOT pushed
  to https://github.com/arcsale/arcsale (repo still holds only the initial
  commit). Delivery route (GitHub push vs zip) is Faiq's choice.
- Seed tenants for testing: City Pharmacy, Burger Bites, Sunbeam Bakery
  and Mart, and Glow Studio Salon (logins in ~/workspace/arcsale/README.md,
  local testing only). City Pharmacy also has seed branches Lahore Main
  (LHR) and Karachi Branch (KHI).
