import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { serverMeldet } from "./hilfen/melden.ts";

// Every page of the route tree, in light and dark, on the desktop and a phone, checked with axe; the
// `pages` check (checks.json) reads the paths in this file. A service's page opens one a server
// reported. The session is the first owner's (e2e/einrichtung.setup.ts).
const pages = [
  "/",
  "/dienste/beispiel",
  "/protokoll",
  "/protokoll?tab=aenderungen",
  "/einstellungen",
  "/einstellungen?tab=melden",
  "/einstellungen?tab=konten",
  "/einstellungen?tab=darstellung",
  // outside the shell; with the first owner's session the setup shows its finished state
  "/anmelden",
  "/einrichtung",
  "/einladung",
  "/erster-inhaber",
];

test.use({ locale: "de-DE" });

/** Opens the overview with one reported service at the path's place */
const oeffnen = async (page: Page, pfad: string) => {
  if (pfad !== "/dienste/beispiel") {
    await page.goto(pfad);
    await expect(page).toHaveURL(pfad);
    return;
  }
  const { instanz } = await serverMeldet(page.request);
  await page.goto("/");
  await page.getByRole("link", { name: instanz }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/dienste\/[^/]+$/);
};

const pruefen = async (page: Page) => {
  await expect(page.locator("main h1")).toBeAttached();
  await expect(page.getByText("Lädt …")).toHaveCount(0);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
  // Reflow (WCAG 1.4.10): wide tables scroll in their own box, the page never sideways
  const breite = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(breite[0]).toBeLessThanOrEqual(breite[1] ?? 0);
};

for (const theme of ["light", "dark"] as const) {
  test.describe(`in ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
    });

    for (const path of pages) {
      test(`axe finds nothing on ${path} @phone`, async ({ page }) => {
        await oeffnen(page, path);
        await pruefen(page);
      });
    }

    // Under 768 px the services are a list of entries instead of the wide table (DESIGN.md,
    // "Tabelle auf dem Handy"); each entry is one link of at least 44 px to its page
    test("the services are a list of entries on a phone, a table from 768 px @phone", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const { instanz } = await serverMeldet(page.request);
      await page.goto("/");
      const liste = page.getByRole("list", { name: "Dienste", exact: true });
      const tabelle = page.getByRole("region", { name: "Dienste", exact: true });
      const li = liste.getByRole("listitem").filter({ hasText: instanz });
      await expect(li).toBeVisible();
      await expect(tabelle).toHaveCount(0);
      await expect(li.getByRole("link")).toHaveCount(1);
      await expect(li.locator("dt")).toHaveCount(2);
      await pruefen(page);
      const box = await li.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      await page.setViewportSize({ width: 768, height: 1024 });
      await expect(tabelle).toBeVisible();
      await expect(liste).toHaveCount(0);
      await page.setViewportSize({ width: 390, height: 844 });
      // a tap at the right edge, far from the name, opens the page
      await li.click({ position: { x: (box?.width ?? 2) - 4, y: 4 } });
      await expect(page).toHaveURL(/\/dienste\/[^/]+$/);
    });

    test("axe finds nothing in the navigation drawer", async ({ page }) => {
      // At phone width in both projects: the drawer replaces the sidebar below md
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/");
      await page.getByRole("button", { name: "Navigation", exact: true }).click();
      await expect(page.getByRole("dialog", { name: "Navigation" })).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  });
}
