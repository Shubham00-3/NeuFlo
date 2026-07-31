import { expect, test, chromium, type BrowserContext, type Page } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXT = path.resolve(__dirname, "../apps/extension/dist");
const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:8787";
const CAPTURE_SETTLE_MS = 1_700;

type Device = { deviceId: string; apiKey: string };
type LocalState = {
  framesCaptured?: number;
  framesSent?: number;
  framesDeduped?: number;
  captureSkipped?: Record<string, number>;
};
type ExportRow = {
  type: "manifest" | "event" | "frame" | "analysis";
  data?: Record<string, unknown>;
};

const fixtures: Record<string, string> = {
  "/consent": fixture(
    "Consent gate",
    "#f4d35e",
    "#0d3b66",
    "radial-gradient(circle, #ee964b 8%, transparent 9%)",
  ),
  "/happy/one": fixture(
    "Happy one",
    "#003049",
    "#fdf0d5",
    "linear-gradient(90deg, #c1121f 50%, #669bbc 50%)",
  ),
  "/happy/two": fixture(
    "Happy two",
    "#386641",
    "#f2e8cf",
    "repeating-linear-gradient(45deg, #a7c957 0 30px, #bc4749 30px 60px)",
  ),
  "/happy/three": fixture(
    "Happy three",
    "#240046",
    "#e0aaff",
    "conic-gradient(#ff9e00, #9d4edd, #3c096c, #ff9e00)",
  ),
  "/sensitive": `<!doctype html><html><head><title>Private checkout</title><style>
    body{margin:0;min-height:100vh;background:linear-gradient(135deg,#111827,#7f1d1d);color:white;font:24px system-ui}
    main{width:600px;margin:80px auto;padding:48px;background:#fff;color:#111;border-radius:24px}
    label{display:block;margin:24px 0 8px}input{width:100%;padding:18px;font-size:22px;box-sizing:border-box}
  </style></head><body><main><h1>Private checkout</h1>
    <label>Password</label><input type="password" value="top-secret">
    <label>Card</label><input autocomplete="cc-number" value="4111 1111 1111 1111">
  </main></body></html>`,
  "/blocked": fixture(
    "Blocked host",
    "#780000",
    "#fdf0d5",
    "repeating-radial-gradient(circle, #c1121f 0 20px, #003049 21px 40px)",
  ),
  "/paused": fixture(
    "Paused",
    "#14213d",
    "#fca311",
    "linear-gradient(20deg, #000 35%, #e5e5e5 35% 65%, #000 65%)",
  ),
  "/resumed": fixture(
    "Resumed",
    "#006d77",
    "#edf6f9",
    "repeating-linear-gradient(90deg, #e29578 0 40px, #83c5be 40px 80px)",
  ),
  "/dedup": fixture(
    "Exactly the same",
    "#03045e",
    "#caf0f8",
    "repeating-linear-gradient(135deg, #0077b6 0 24px, #90e0ef 24px 48px)",
  ),
};

function fixture(title: string, background: string, color: string, pattern: string): string {
  return `<!doctype html><html><head><title>${title}</title><style>
    body{margin:0;min-height:100vh;background:${background};color:${color};font:32px system-ui;overflow:hidden}
    .pattern{position:absolute;inset:0 50% 0 0;background:${pattern}}
    main{position:relative;margin:120px 8%;padding:56px;border:12px solid currentColor;background:${background}}
    h1{font-size:72px;margin:0 0 24px}p{font-size:30px}
  </style></head><body><div class="pattern"></div><main><h1>${title}</h1><p>NeoFlo real Chrome fixture</p></main></body></html>`;
}

async function registerDevice(): Promise<Device> {
  const response = await fetch(`${API_BASE_URL}/v1/devices/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ label: "e2e", consentVersion: 1 }),
  });
  if (!response.ok) {
    throw new Error(`Device registration failed: HTTP ${response.status} ${await response.text()}`);
  }
  const device = (await response.json()) as Device;
  expect(device.deviceId).toBeTruthy();
  expect(device.apiKey).toMatch(/^nfl_/);
  return device;
}

async function readExport(device: Device): Promise<ExportRow[]> {
  const response = await fetch(`${API_BASE_URL}/v1/export`, {
    headers: { Authorization: `Bearer ${device.apiKey}` },
  });
  if (!response.ok) {
    throw new Error(`Export failed: HTTP ${response.status} ${await response.text()}`);
  }
  return (await response.text())
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as ExportRow);
}

test.describe("NeoFlo extension capture pipeline", () => {
  test.skip(!process.env.RUN_EXT_E2E, "Set RUN_EXT_E2E=1 to run headed extension E2E");
  test.describe.configure({ mode: "serial" });

  let context: BrowserContext;
  let extensionPage: Page;
  let extensionId: string;
  let fixtureServer: Server;
  let fixtureBaseUrl: string;

  test.beforeAll(async () => {
    if (!existsSync(path.join(EXT, "manifest.json"))) {
      throw new Error(`Built extension not found at ${EXT}; run the extension build first`);
    }

    const ready = await fetch(`${API_BASE_URL}/readyz`).catch((error: unknown) => {
      throw new Error(`API unreachable at ${API_BASE_URL}: ${String(error)}`);
    });
    if (!ready.ok) {
      throw new Error(
        `API not ready at ${API_BASE_URL}: HTTP ${ready.status} ${await ready.text()}`,
      );
    }

    fixtureServer = createServer((request, response) => {
      const pathname = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
      const body = fixtures[pathname];
      response.writeHead(body ? 200 : 404, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      response.end(body ?? "Not found");
    });
    await new Promise<void>((resolve, reject) => {
      fixtureServer.once("error", reject);
      fixtureServer.listen(0, "127.0.0.1", resolve);
    });
    const address = fixtureServer.address();
    if (!address || typeof address === "string") throw new Error("Fixture server did not bind");
    fixtureBaseUrl = `http://127.0.0.1:${address.port}`;

    context = await chromium.launchPersistentContext("", {
      channel: "chromium",
      headless: false,
      args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
    });
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker", { timeout: 15_000 }).catch(() => undefined));
    if (!worker) throw new Error(`NeoFlo service worker failed to load from ${EXT}`);
    extensionId = new URL(worker.url()).host;
    if (!extensionId) throw new Error(`Could not determine extension id from ${worker.url()}`);

    extensionPage = await context.newPage();
    const response = await extensionPage.goto(`chrome-extension://${extensionId}/options.html`);
    if (!response?.ok()) {
      throw new Error(`NeoFlo options page failed to load for extension ${extensionId}`);
    }
  });

  test.afterAll(async () => {
    await context?.close();
    if (fixtureServer) {
      await new Promise<void>((resolve, reject) =>
        fixtureServer.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  async function configure(device: Device, overrides: Record<string, unknown> = {}): Promise<void> {
    await extensionPage.bringToFront();
    await extensionPage.evaluate(
      async ({ apiBaseUrl, credentials, patch }) => {
        chrome.idle.setDetectionInterval(3_600);
        await chrome.storage.local.clear();
        await chrome.storage.session.clear();
        await chrome.storage.local.set({
          consentGranted: true,
          consentVersion: 1,
          apiBaseUrl,
          deviceId: credentials.deviceId,
          apiKey: credentials.apiKey,
          paused: false,
          localOnly: false,
          captureMode: "A",
          blocklist: [],
          framesCaptured: 0,
          framesSent: 0,
          framesDeduped: 0,
          captureSkipped: {},
          ...patch,
        });
        await chrome.storage.session.set({
          isIdle: false,
          lastCaptureAt: 0,
          lastDhash: null,
          sessionId: null,
        });
      },
      { apiBaseUrl: API_BASE_URL, credentials: device, patch: overrides },
    );
    await extensionPage.reload();
    await extensionPage.waitForTimeout(CAPTURE_SETTLE_MS);
  }

  async function patchLocal(patch: Record<string, unknown>): Promise<void> {
    await extensionPage.bringToFront();
    await extensionPage.evaluate(async (value) => chrome.storage.local.set(value), patch);
    await extensionPage.reload();
  }

  async function localState(): Promise<LocalState> {
    return extensionPage.evaluate(async () =>
      chrome.storage.local.get(["framesCaptured", "framesSent", "framesDeduped", "captureSkipped"]),
    );
  }

  async function flushOutbox(): Promise<void> {
    await extensionPage.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          chrome.runtime.sendMessage({ type: "flush_outbox" }, (result) => {
            const error = chrome.runtime.lastError;
            if (error) reject(new Error(error.message));
            else if (!result?.ok) reject(new Error("Outbox flush was not acknowledged"));
            else resolve();
          });
        }),
    );
  }

  async function openFixture(pathname: string): Promise<Page> {
    const page = await context.newPage();
    await page.goto(`${fixtureBaseUrl}${pathname}`, { waitUntil: "load" });
    return page;
  }

  async function triggerPostLoadCapture(page: Page): Promise<void> {
    // tabs.onUpdated can beat document_idle. A real click arrives through the
    // content-script port after the fail-closed sensitive-field scanner is armed.
    await expect
      .poll(async () =>
        extensionPage.evaluate(async () => {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (!tab?.id) return false;
          try {
            const result = (await chrome.tabs.sendMessage(tab.id, {
              type: "get_sensitive_rects",
            })) as { ok?: boolean };
            return result.ok === true;
          } catch {
            return false;
          }
        }),
      )
      .toBe(true);
    await page.locator("h1").click();
  }

  test("consent gate skips capture and stores nothing server-side", async () => {
    const device = await registerDevice();
    await configure(device, { consentGranted: false, consentVersion: 0 });
    const page = await openFixture("/consent");

    await expect
      .poll(async () => (await localState()).captureSkipped?.no_consent ?? 0)
      .toBeGreaterThan(0);
    expect((await readExport(device)).filter((row) => row.type === "frame")).toHaveLength(0);
    await page.close();
  });

  test("happy path captures, uploads, and emits a keyframe event", async () => {
    const device = await registerDevice();
    await configure(device);
    const page = await context.newPage();

    for (const pathname of ["/happy/one", "/happy/two", "/happy/three"]) {
      const before = (await localState()).framesCaptured ?? 0;
      await page.goto(`${fixtureBaseUrl}${pathname}`, { waitUntil: "load" });
      await triggerPostLoadCapture(page);
      await expect
        .poll(async () => (await localState()).framesCaptured ?? 0)
        .toBeGreaterThan(before);
      await page.waitForTimeout(CAPTURE_SETTLE_MS);
    }

    const state = await localState();
    expect(state.framesCaptured).toBeGreaterThan(0);
    expect(state.framesSent).toBeGreaterThan(0);
    await flushOutbox();
    await expect
      .poll(async () => (await readExport(device)).filter((row) => row.type === "frame").length)
      .toBeGreaterThan(0);
    await expect
      .poll(
        async () =>
          (await readExport(device)).filter(
            (row) => row.type === "event" && row.data?.kind === "keyframe",
          ).length,
      )
      .toBeGreaterThan(0);
    await page.close();
  });

  test("password and payment fields are redacted before upload", async () => {
    const device = await registerDevice();
    await configure(device);
    const page = await openFixture("/sensitive");
    await triggerPostLoadCapture(page);

    await expect
      .poll(async () =>
        (await readExport(device))
          .filter((row) => row.type === "frame")
          .some((row) => Number(row.data?.redacted_regions ?? 0) >= 1),
      )
      .toBe(true);
    await page.close();
  });

  test("blocklist skips the fixture host without uploading", async () => {
    const device = await registerDevice();
    await configure(device, { blocklist: ["127.0.0.1"] });
    const page = await openFixture("/blocked");

    await expect
      .poll(async () => (await localState()).captureSkipped?.blocklisted ?? 0)
      .toBeGreaterThan(0);
    expect((await readExport(device)).filter((row) => row.type === "frame")).toHaveLength(0);
    await page.close();
  });

  test("pause prevents capture and unpausing resumes it", async () => {
    const device = await registerDevice();
    await configure(device, { paused: true });
    const page = await openFixture("/paused");

    await expect
      .poll(async () => (await localState()).captureSkipped?.paused ?? 0)
      .toBeGreaterThan(0);
    expect((await localState()).framesCaptured ?? 0).toBe(0);
    expect((await readExport(device)).filter((row) => row.type === "frame")).toHaveLength(0);

    await patchLocal({ paused: false });
    await page.bringToFront();
    await page.goto(`${fixtureBaseUrl}/resumed`, { waitUntil: "load" });
    await triggerPostLoadCapture(page);
    await expect.poll(async () => (await localState()).framesCaptured ?? 0).toBeGreaterThan(0);
    await expect
      .poll(async () => (await readExport(device)).filter((row) => row.type === "frame").length)
      .toBeGreaterThan(0);
    await page.close();
  });

  test("visually identical navigation is deduplicated", async ({
    browserName: _browserName,
  }, testInfo) => {
    const device = await registerDevice();
    await configure(device);
    const page = await openFixture("/dedup");
    await triggerPostLoadCapture(page);
    await expect.poll(async () => (await localState()).framesSent ?? 0).toBeGreaterThan(0);
    await page.waitForTimeout(CAPTURE_SETTLE_MS);

    const first = await localState();
    await page.reload({ waitUntil: "load" });
    await triggerPostLoadCapture(page);
    await expect
      .poll(async () => (await localState()).framesCaptured ?? 0)
      .toBeGreaterThan(first.framesCaptured ?? 0);
    await expect
      .poll(async () => (await localState()).framesDeduped ?? 0)
      .toBeGreaterThan(first.framesDeduped ?? 0);

    const final = await localState();
    expect(final.framesSent).toBe(first.framesSent);
    const captured = final.framesCaptured ?? 0;
    const deduped = final.framesDeduped ?? 0;
    const ratio = captured === 0 ? 0 : (deduped / captured) * 100;
    testInfo.annotations.push({
      type: "dedup-ratio",
      description: `${deduped}/${captured} (${ratio.toFixed(1)}%)`,
    });
    console.log(`NeoFlo extension E2E dedup ratio: ${deduped}/${captured} (${ratio.toFixed(1)}%)`);
    await page.close();
  });
});
