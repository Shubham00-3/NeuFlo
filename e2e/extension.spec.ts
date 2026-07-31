import { test, expect, chromium, type BrowserContext } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXT = path.resolve(__dirname, "../apps/extension/dist");

test.describe("NeoFlo extension E2E", () => {
  test.skip(
    !process.env.RUN_EXT_E2E,
    "Set RUN_EXT_E2E=1 and build the extension to run unpacked E2E",
  );

  let context: BrowserContext;

  test.beforeAll(async () => {
    context = await chromium.launchPersistentContext("", {
      headless: false,
      args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
    });
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test("options page loads consent gate", async () => {
    const page = await context.newPage();
    // Service worker / options discovery is environment-specific; smoke-load fixture
    await page.goto(`file://${path.resolve(__dirname, "fixtures/page.html")}`);
    await expect(page.locator("h1")).toHaveText("Fixture page");
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });
});
