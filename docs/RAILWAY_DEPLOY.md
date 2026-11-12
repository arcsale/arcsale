# Deploy ArcSale on Railway

One Railway service serves the whole project: the Express API and the
built React frontend share one URL. No separate frontend hosting is
needed. The code for this is already in the repo: a `Dockerfile` at the
repo root, `railway.json`, and production static serving in
`server/src/index.js`.

## What you need first

- The code pushed to GitHub, repo `arcsale/arcsale`. Railway deploys
  from the repo, so push first.
- A Railway account.
- A MongoDB database. Two options:
  - A Railway MongoDB service in the same project, recommended.
  - MongoDB Atlas, using the connection string from Atlas. The Atlas
    database user password must be reset in Atlas under Database Access
    first, because the generated password from setup was not saved
    anywhere.

## Steps

1. In Railway, create a new project and choose Deploy from GitHub repo.
   Select the `arcsale/arcsale` repo. Railway detects the `Dockerfile`
   at the repo root and builds it. The build installs the client, builds
   the React app, installs the server, and starts one Node process.
2. Add the database. In the same Railway project, choose New, then
   Database, then MongoDB. Wait until the MongoDB service shows as
   running.
3. Open the ArcSale service, go to Variables, and set these three:
   - `MONGO_URI` = `${{MongoDB.MONGO_URL}}`
     This references the Railway MongoDB service. If you use Atlas
     instead, paste the Atlas connection string here.
   - `JWT_SECRET` = a long random secret. Generate one with:
     `openssl rand -hex 32`
   - `NODE_ENV` = `production`
   - Do not set `PORT`. Railway assigns it and the server reads it.
   - Do not set `FRONTEND_URL`. The frontend and the API share one
     origin on Railway, so it is not needed.
4. Deploy. Railway redeploys when the variables change. When the deploy
   finishes, open the service Settings, generate a public domain, and
   open the link. The login page should load.
5. Check the health endpoint. Open `<your-link>/api/health` in the
   browser. It should show `"status": "ok"` and
   `"database": "connected"`. If it shows `"database": "disconnected"`,
   the `MONGO_URI` value is wrong or the database service is not
   running yet.

## Seed the database once

A fresh database is empty, so nobody can log in until the seed runs.
Set `SEED_ON_BOOT=true` as a Railway variable and the server seeds an
empty database on first start. The seed creates only the super admin.
New shops start empty, and each shop owner adds their own products,
services and branches from the app. It is safe to run more than once,
it skips anything that already exists.

You can also set the super admin login as Railway variables before
the first deploy:

- `SEED_SUPERADMIN_EMAIL`, default `admin@arcsale.local`
- `SEED_SUPERADMIN_PASSWORD`, default `Admin12345`

Change these passwords before real use.

## Remove old demo data from a live database once

Databases seeded before demo data was removed from the project still
hold the four demo shops and their starter items. To clear them, set
`REMOVE_DEMO_DATA=true` as a Railway variable together with
`SEED_ON_BOOT=true` for one deploy. On start the server deletes the
demo shops City Pharmacy, Burger Bites, Sunbeam Bakery and Mart and
Glow Studio Salon with all of their data, plus any leftover starter
products and services in other shops. Real shops and everything their
owners added are kept. Set `REMOVE_DEMO_DATA=false` again after the
live data is clean, so later restarts do not run the cleanup.

## First test on the live link

1. Open the live link and log in as super admin:
   `admin@arcsale.local` with the seed super admin password.
2. On Admin Home, use Register Shop to create a new shop. The shop
   gets its own link, `/t/<slug>`, which opens only that shop POS.
3. Log in as the new shop owner and add a product, then make a sale
   and check the receipt. The receipt shows the shop branding at the
   top and Powered by Arcignite at the bottom.
4. On All Shops, deactivate the shop and check that its owner login
   and POS link stop working, then reactivate it.
5. Check the daily report and try a return by invoice number.

## How it is built

- `Dockerfile`: three stages. The first builds the React app with
  `npm run build` in `client/`. The second installs the server
  dependencies with `npm ci --omit=dev`. The final image copies the
  built `client/dist` and the server code, then starts
  `node server/src/index.js`.
- `railway.json`: tells Railway to use the Dockerfile builder, checks
  `/api/health` after deploy, and restarts the service on failure.
- `server/src/index.js`: when `NODE_ENV` is `production`, the server
  serves `client/dist` as static files and falls back to `index.html`
  for app routes such as `/login`, `/admin` and `/t/:slug`. API routes
  under `/api/*` are unaffected. The server binds `0.0.0.0` and reads
  `PORT` from the environment.
- `client/src/api.js`: the API base is the relative path `/api`, so the
  browser calls the same origin in production. `VITE_API_URL` still
  overrides it when set.
- `client/vite.config.js`: in local development the Vite dev server
  forwards `/api` calls to the backend on port 5000, so the relative
  base works in development too.
- Nothing is hard coded. No `.env` file and no `node_modules` folder
  is committed. The build needs no secrets.

## If the deploy fails

- Build fails on `npm ci`: the lock files `client/package-lock.json`
  and `server/package-lock.json` must be committed. They are.
- Deploy starts but the page shows an error: open the deploy logs and
  check for `MONGO_URI is not set` or a MongoDB connection failure.
- Login page loads but login fails: the database is empty. Run the
  seed command above once.
- The app loads but API calls fail with a network error: check that
  `NODE_ENV` is `production` on the Railway service. Without it, the
  server does not serve the frontend.
