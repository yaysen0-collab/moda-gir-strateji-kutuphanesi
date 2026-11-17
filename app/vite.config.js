import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  // Relative paths so the build also works from Capacitor's local file server.
  base: "./",
  resolve: {
    alias: { "@content": fileURLToPath(new URL("../content", import.meta.url)) },
  },
  server: { host: true, fs: { allow: [".."] } },
  build: { target: "es2022", outDir: "dist", assetsInlineLimit: 0 },
});
