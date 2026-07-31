import { defineConfig } from "vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const extensionRoot = fileURLToPath(new URL(".", import.meta.url));

/** Content scripts are classic scripts in MV3 and cannot contain ESM imports. */
export default defineConfig({
  build: {
    outDir: resolve(extensionRoot, "dist"),
    emptyOutDir: false,
    sourcemap: true,
    lib: {
      entry: resolve(extensionRoot, "src/content/index.ts"),
      formats: ["iife"],
      name: "NeoFloContent",
      fileName: () => "content.js",
    },
  },
});
