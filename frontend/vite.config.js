import { defineConfig } from "vite";
export default defineConfig({
  preview: {
    headers: {
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.tile.openstreetmap.org; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  },
  server: {
    host: "127.0.0.1",
    proxy: { "/api": process.env.GRIDPULSE_API_URL || "http://127.0.0.1:8081" },
  },
});

