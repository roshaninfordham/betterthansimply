import { chromium } from "playwright";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const extensionPath = resolve("dist");
const userDataDir = await mkdtemp(join(tmpdir(), "bts-extension-"));
const screenshotPath = resolve("output/playwright/sidepanel.png");

await mkdir("output/playwright", { recursive: true });

const context = await chromium.launchPersistentContext(userDataDir, {
  headless: false,
  viewport: { width: 420, height: 820 },
  args: [
    `--disable-extensions-except=${extensionPath}`,
    `--load-extension=${extensionPath}`,
    "--no-first-run",
    "--no-default-browser-check"
  ]
});

try {
  const serviceWorker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker", { timeout: 15_000 }));
  const extensionId = new URL(serviceWorker.url()).hostname;
  const manifest = await serviceWorker.evaluate(() => chrome.runtime.getManifest());

  if (manifest.manifest_version !== 3) throw new Error("Expected Manifest V3.");
  if (!manifest.permissions?.includes("sidePanel")) throw new Error("Missing sidePanel permission.");
  if (manifest.host_permissions?.length) throw new Error("Host permissions must not be requested at install time.");
  if (manifest.content_scripts?.length) throw new Error("Static content scripts are disabled to avoid install-time host access.");
  if (!manifest.optional_host_permissions?.includes("https://*.greenhouse.io/*")) throw new Error("Expected known ATS optional permissions.");

  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.getByText("BetterThanSimply").waitFor();
  await page.getByText("No auto-submit").waitFor();
  await page.screenshot({ path: screenshotPath, fullPage: true });

  console.log(`PASS extension loaded: ${manifest.name} ${manifest.version}`);
  console.log(`  id=${extensionId}`);
  console.log(`  screenshot=${screenshotPath}`);
} finally {
  await context.close();
  await rm(userDataDir, { recursive: true, force: true });
}
