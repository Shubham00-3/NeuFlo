import { createWriteStream, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const dist = resolve(root, "dist");
const out = resolve(root, "neoflo-lens.zip");

if (!existsSync(dist)) {
  console.error("dist/ missing — run pnpm build first");
  process.exit(1);
}

// Prefer system zip/tar; fall back to a simple note if unavailable.
try {
  if (process.platform === "win32") {
    execSync(
      `powershell -NoProfile -Command "Compress-Archive -Path '${dist}\\*' -DestinationPath '${out}' -Force"`,
      { stdio: "inherit" },
    );
  } else {
    execSync(`cd "${dist}" && zip -r "${out}" .`, { stdio: "inherit" });
  }
  console.log("wrote", out);
} catch (err) {
  console.error("zip failed", err);
  process.exit(1);
}
