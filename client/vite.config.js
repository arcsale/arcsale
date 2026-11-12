import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Local development only: the Vite dev server forwards API calls to
    // the backend on port 5000, so the relative /api base works here too.
    proxy: { "/api": "http://localhost:5000" },
  },
});
