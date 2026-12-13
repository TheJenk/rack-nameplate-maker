import { defineConfig } from "vite";

export default defineConfig({
  base: "./", // works at any GitHub Pages path
  worker: { format: "es" },
  optimizeDeps: { exclude: ["manifold-3d"] }, // it finds its .wasm by relative path
  build: { target: "es2022", chunkSizeWarningLimit: 900 },
});
