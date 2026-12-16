import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/** Same-origin builds (VITE_API_URL unset) rely on this in development. */
const API_TARGET = "http://localhost:8080";

export default defineConfig({
  plugins: [react()],
  // sockjs-client references the Node `global`; browsers only have globalThis.
  define: {
    global: "globalThis",
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: API_TARGET, changeOrigin: true },
      "/ws": { target: API_TARGET, changeOrigin: true, ws: true },
    },
  },
  preview: {
    port: 5173,
    strictPort: true,
  },
});
