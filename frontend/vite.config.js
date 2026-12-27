import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  server: {
    strictPort: true,
    proxy: {
      "/ws": {
        target: process.env.BACKEND_URL || "http://localhost:3000",
        ws: true,
      },
      "/api":
        process.env.BACKEND_URL ||
        loadEnv(mode, "..", "BACKEND_").BACKEND_URL ||
        "http://localhost:3000",
    },
  },
}));
