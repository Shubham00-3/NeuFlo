import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { copyFileSync, mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";

/** Multi-entry MV3 build — no crxjs/wxt; hand-written manifest + explicit rollup inputs. */
export default defineConfig({
  plugins: [
    react(),
    {
      name: "neoflo-extension-assets",
      closeBundle() {
        const dist = resolve(__dirname, "dist");
        mkdirSync(dist, { recursive: true });
        mkdirSync(resolve(dist, "icons"), { recursive: true });
        copyFileSync(resolve(__dirname, "manifest.json"), resolve(dist, "manifest.json"));
        for (const size of ["16", "48", "128"]) {
          const src = resolve(__dirname, `public/icons/${size}.png`);
          if (existsSync(src)) {
            copyFileSync(src, resolve(dist, `icons/${size}.png`));
          }
        }
        // Ensure HTML entry names match manifest
        for (const page of ["popup", "options", "sidepanel", "offscreen"]) {
          const htmlPath = resolve(dist, `${page}.html`);
          if (existsSync(htmlPath)) {
            let html = readFileSync(htmlPath, "utf8");
            // Vite may emit nested paths; normalize script refs if needed
            writeFileSync(htmlPath, html);
          }
        }
      },
    },
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      input: {
        background: resolve(__dirname, "src/background/index.ts"),
        content: resolve(__dirname, "src/content/index.ts"),
        popup: resolve(__dirname, "src/ui/popup/index.html"),
        options: resolve(__dirname, "src/ui/options/index.html"),
        sidepanel: resolve(__dirname, "src/ui/sidepanel/index.html"),
        offscreen: resolve(__dirname, "src/offscreen/offscreen.html"),
        "dhash.worker": resolve(__dirname, "src/workers/dhash.worker.ts"),
      },
      output: {
        entryFileNames: (chunk) => {
          if (chunk.name === "background") return "background.js";
          if (chunk.name === "content") return "content.js";
          if (chunk.name === "dhash.worker") return "dhash.worker.js";
          return "assets/[name]-[hash].js";
        },
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
