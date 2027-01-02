import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

// What a user does, on the desktop and on a phone: every spec runs on `desktop`, specs tagged @phone
// also on `phone`. The e2e ports (Zentrale 28300, Vite 5182) keep clear of a running dev server
// (skill checks). Layout from Speicherstadt/kennwort, playwright.config.ts.
const port = 5182;
const zentralePort = 28300;
// Where the pinned Playwright's own browser is missing (some sandboxes), CHROMIUM_PATH names another
const executablePath = process.env.CHROMIUM_PATH;
const launchOptions = executablePath ? { executablePath } : {};
// A fresh database per run and a key for tests only (32 bytes of 0x07, publicly known). Workers load
// this file again: they inherit the directory of the main process through SZ_E2E_DATEN, where the
// Zentrale's log (with the setup code) and the first owner's session lie (e2e/hilfen/inhaber.ts)
process.env.SZ_E2E_DATEN ??= mkdtempSync(join(tmpdir(), "sz-test-e2e-"));
const daten = process.env.SZ_E2E_DATEN;
const testSchluessel = Buffer.alloc(32, 7).toString("base64");
const inhaberSitzung = join(daten, "inhaber.json");
// The demo build with its fixtures and hash routes (e2e/demo.spec.ts), no Zentrale behind it
const demoPort = 5184;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  workers: process.env.CI ? 4 : "50%",
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${port}`, trace: "off" },
  projects: [
    // The first owner through the setup code, once: its session is every other test's
    {
      name: "einrichtung",
      testMatch: /einrichtung\.setup\.ts/,
      use: { ...devices["Desktop Chrome"], launchOptions },
    },
    {
      name: "desktop",
      dependencies: ["einrichtung"],
      testIgnore: /demo\.spec/,
      use: { ...devices["Desktop Chrome"], launchOptions, storageState: inhaberSitzung },
    },
    {
      name: "phone",
      grep: /@phone/,
      dependencies: ["einrichtung"],
      testIgnore: /demo\.spec/,
      use: { ...devices["Pixel 7"], launchOptions, storageState: inhaberSitzung },
    },
    // every route of the demo build, which no signed-in spec sees
    {
      name: "demo",
      testMatch: /demo\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        launchOptions,
        baseURL: `http://localhost:${demoPort}/steuerzentrale/demo/`,
      },
    },
  ],
  webServer: [
    {
      // the log goes to a file: the setup code for the first owner stands there
      command: `bun apps/zentrale/src/main.ts > ${join(daten, "zentrale.log")} 2>&1`,
      port: zentralePort,
      reuseExistingServer: false,
      env: {
        STEUERZENTRALE_PORT: String(zentralePort),
        STEUERZENTRALE_DATA: daten,
        STEUERZENTRALE_SECRET_KEY: testSchluessel,
        // the origin people use: the interface on Vite's port, which passes /api on
        STEUERZENTRALE_URL: `http://localhost:${port}`,
        // the hosts of the tests are made up: no check from outside asks for them
        STEUERZENTRALE_AUSSEN_PRUEFUNG: "aus",
      },
    },
    {
      command: "bun run --cwd apps/web build --mode demo && bun run --cwd apps/web preview",
      port,
      reuseExistingServer: false,
      env: { STEUERZENTRALE_API_PORT: String(zentralePort) },
    },
    {
      // the demo as `build:demo` makes it (apps/web/package.json), in a folder of its own. --bypass-lock:
      // Vite refuses a second preview of one project (since 8.4), and the interface above runs in one
      command: `cd apps/web && bunx vite build --mode demo --outDir dist-demo-e2e && bunx vite preview --outDir dist-demo-e2e --port ${demoPort} --strictPort --bypass-lock`,
      port: demoPort,
      reuseExistingServer: false,
      env: {
        VITE_OHNE_ANMELDUNG: "1",
        VITE_DEMO_SEITE: "1",
        STEUERZENTRALE_WEB_BASE: "/steuerzentrale/demo/",
      },
    },
  ],
});
