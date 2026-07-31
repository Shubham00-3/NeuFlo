import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve, dirname, relative } from "node:path";
import {
  copyFileSync,
  mkdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

function findHtml(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const p = resolve(dir, name);
    if (statSync(p).isDirectory()) findHtml(p, acc);
    else if (name.endsWith(".html")) acc.push(p);
  }
  return acc;
}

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

        // Flatten HTML to dist root with paths relative to dist/
        const mapping: Record<string, string> = {
          popup: "popup.html",
          options: "options.html",
          sidepanel: "sidepanel.html",
          offscreen: "offscreen.html",
        };
        for (const htmlPath of findHtml(dist)) {
          let base = "";
          for (const key of Object.keys(mapping)) {
            if (htmlPath.includes(key)) {
              base = mapping[key]!;
              break;
            }
          }
          if (!base) continue;
          let html = readFileSync(htmlPath, "utf8");
          const fromDir = dirname(htmlPath);
          // Rewrite relative asset refs to be from dist root
          html = html.replace(/(src|href)="(\.?\.?\/?[^"]+)"/g, (_m, attr, url: string) => {
            if (url.startsWith("http") || url.startsWith("data:") || url.startsWith("chrome")) {
              return `${attr}="${url}"`;
            }
            const abs = resolve(fromDir, url);
            const rel = relative(dist, abs).replace(/\\/g, "/");
            return `${attr}="${rel}"`;
          });
          writeFileSync(resolve(dist, base), html);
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
