const cors = require("cors");
const dotenv = require("dotenv");
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");

dotenv.config();

const authRoutes = require("./routes/auth");
const bookingRoutes = require("./routes/bookings");
const branchRoutes = require("./routes/branches");
const heldOrderRoutes = require("./routes/heldOrders");
const productRoutes = require("./routes/products");
const reportRoutes = require("./routes/reports");
const returnRoutes = require("./routes/returns");
const saleRoutes = require("./routes/sales");
const serviceRoutes = require("./routes/services");
const tenantRoutes = require("./routes/tenants");
const wastageRoutes = require("./routes/wastage");
const { cleanupDemoData } = require("./utils/cleanupDemo");
const { seed } = require("./utils/seed");

const app = express();
const PORT = process.env.PORT || 5000;

// Same origin in production, so no separate frontend origin is needed.
// FRONTEND_URL is only used when the frontend runs on its own origin,
// for example the Vite dev server on localhost.
const corsOrigin =
  process.env.FRONTEND_URL || (process.env.NODE_ENV === "production" ? true : "http://localhost:5173");

app.use(cors({ origin: corsOrigin }));
app.use(express.json());

let dbConnected = false;
let dbError = null;

async function connectDb(uri) {
  if (!uri) {
    dbError = "MONGO_URI is not set";
    console.error("Database error: MONGO_URI is not set in .env");
    return;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    dbConnected = true;
    dbError = null;
    console.log("Connected to MongoDB");
  } catch (error) {
    dbConnected = false;
    dbError = error.message;
    console.error("Database connection failed:", error.message);
  }
}

mongoose.connection.on("disconnected", () => {
  dbConnected = false;
});
mongoose.connection.on("connected", () => {
  dbConnected = true;
  dbError = null;
});

app.get("/api/health", (req, res) => {
  return res.json({
    database: dbConnected ? "connected" : "disconnected",
    databaseError: dbConnected ? null : dbError,
    name: "ArcSale",
    status: dbConnected ? "ok" : "degraded",
    time: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/tenants", tenantRoutes);
app.use("/api/branches", branchRoutes);
app.use("/api/products", productRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/sales", saleRoutes);
app.use("/api/returns", returnRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/wastage", wastageRoutes);
app.use("/api/held-orders", heldOrderRoutes);

// In production the server also serves the built React frontend from
// client/dist, so one service answers both the app and the API.
// The SPA fallback sends index.html for app routes such as /login,
// /admin and /t/:slug, while /api/* routes keep their JSON responses.
if (process.env.NODE_ENV === "production") {
  const clientDist = path.join(__dirname, "..", "..", "client", "dist");
  app.use(express.static(clientDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      return next();
    }
    return res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use((req, res) => {
  return res.status(404).json({ message: "Route not found" });
});

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ArcSale server running on port ${PORT}`);
  });
  connectDb(process.env.MONGO_URI).then(async () => {
    if (!dbConnected) {
      console.log("Server is running without a database connection. Check MONGO_URI and start MongoDB, then restart the server.");
      return;
    }
    // On hosted deploys there is no terminal to run the seed command in,
    // so SEED_ON_BOOT=true fills an empty database on first start.
    // The seed only creates what is missing, so re-runs are safe.
    if (process.env.SEED_ON_BOOT === "true") {
      try {
        await seed();
      } catch (error) {
        console.error("Startup seed failed:", error.message);
      }
      // One-time cleanup of the demo shops and starter catalog, for
      // databases seeded before demo data was removed from the project.
      // Set REMOVE_DEMO_DATA=true for one deploy, then turn it off
      // again once the live data is clean.
      if (process.env.REMOVE_DEMO_DATA === "true") {
        try {
          await cleanupDemoData();
        } catch (error) {
          console.error("Demo cleanup failed:", error.message);
        }
      }
    }
  });
}

module.exports = { app, connectDb };
