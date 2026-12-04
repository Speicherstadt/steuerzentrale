import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { installationAnlegen } from "./hilfen/installationen.ts";
import { kundeAnlegen } from "./hilfen/kunden.ts";
import { serverAnlegen } from "./hilfen/server.ts";

// Every page of the route tree, in light and dark, on the desktop and a phone, checked with axe; the
// `pages` check (checks.json) reads the paths in this file. Signed in, every page reads the
// Zentrale (Z-406), with whatever the other tests made there; the detail pages open one object of
// each kind made over the API (ECHT), the demo ids in the list only name them; a tab (`?tab=`)
// opens on the same kind of object.
// The session is the first owner's (e2e/einrichtung.setup.ts).
const pages = [
  "/",
  "/server",
  "/server/shared-2",
  "/server/shared-2?tab=auslastung",
  "/server/shared-2?tab=technik",
  "/apps",
  "/apps/lind-haben",
  "/updates",
  "/backups",
  "/kunden",
  "/kunden/praxis-weber",
  "/katalog",
  "/katalog/haben",
  "/protokoll",
  "/protokoll?tab=auftraege",
  "/protokoll?tab=aenderungen",
  "/einstellungen",
  // outside the shell (Z-104); with the first owner's session the setup shows its finished state
  "/anmelden",
  "/einrichtung",
  "/einladung",
  "/erster-inhaber",
];

/** Old addresses and where they lead now; the catalog's old /apps has none, /apps means the apps */
const UMZUEGE = [
  ["/installationen", "/apps"],
  ["/installationen/lind-haben", "/apps/lind-haben"],
  ["/ereignisse", "/protokoll?tab=ereignisse"],
  ["/auftraege", "/protokoll?tab=auftraege"],
  ["/audit", "/protokoll?tab=aenderungen"],
] as const;

test.use({ locale: "de-DE" });

const ECHT: Record<string, (page: Page) => Promise<string>> = {
  "/server/shared-2": async (page) =>
    `/server/${(await serverAnlegen(page.request, "Server 2")).serverId}`,
  "/apps/lind-haben": async (page) => {
    const i = await installationAnlegen(page.request);
    i.agent.trennen();
    return `/apps/${i.installationId}`;
  },
  "/kunden/praxis-weber": async (page) =>
    `/kunden/${(await kundeAnlegen(page.request, "Praxis Weber")).id}`,
};

const pruefen = async (page: Page) => {
  await expect(page.locator("main h1")).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
  // Reflow (WCAG 1.4.10): wide tables scroll in their own box, the page never sideways
  const breite = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(breite[0]).toBeLessThanOrEqual(breite[1] ?? 0);
};

// Under 768 px Apps, Server, Kunden and Backups show a list of entries instead of the wide table
// (DESIGN.md, "Tabelle auf dem Handy"); each entry is one link of at least 44 px to its page.
const LISTEN = [
  { pfad: "/apps", liste: "Apps", ziel: /\/apps\/[^/]+$/ },
  { pfad: "/server", liste: "Alle Server", ziel: /\/server\/[^/]+$/ },
  { pfad: "/kunden", liste: "Alle Kunden", ziel: /\/kunden\/[^/]+$/ },
  { pfad: "/backups", liste: "Backups je Installation", ziel: /\/apps\/[^/]+$/ },
] as const;

for (const theme of ["light", "dark"] as const) {
  test.describe(`in ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
    });

    for (const path of pages) {
      test(`axe finds nothing on ${path} @phone`, async ({ page }) => {
        const [ohneTab = path, tab] = path.split("?");
        const echt = await ECHT[ohneTab]?.(page);
        const ziel = echt ? `${echt}${tab ? `?${tab}` : ""}` : path;
        await page.goto(ziel);
        await expect(page).toHaveURL(ziel);
        await pruefen(page);
      });
    }

    // the addresses before the navigation of 2026-11 (docs/plan.md) lead to their new page
    for (const [alt, neu] of UMZUEGE) {
      test(`axe finds nothing where ${alt} leads @phone`, async ({ page }) => {
        await page.goto(alt);
        await expect(page).toHaveURL(neu);
        await pruefen(page);
      });
    }

    for (const { pfad, liste, ziel } of LISTEN) {
      test(`${pfad} is a list of entries on a phone @phone`, async ({ page }) => {
        // at phone width in both projects, as the drawer test below
        await page.setViewportSize({ width: 390, height: 844 });
        await installationAnlegen(page.request);
        await page.goto(pfad);
        const eintraege = page
          .getByRole("list", { name: liste, exact: true })
          .getByRole("listitem");
        await expect(eintraege.first()).toBeVisible();
        await expect(page.getByRole("region", { name: liste, exact: true })).toHaveCount(0);
        const li = eintraege.first();
        await expect(li.getByRole("link")).toHaveCount(1);
        await expect(li.locator("dt")).toHaveCount(2);
        for (const dt of await li.locator("dt").allTextContents()) expect(dt).toMatch(/:$/);
        const box = await li.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
        expect(box?.x ?? 0).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
        const ul = page.getByRole("list", { name: liste, exact: true });
        expect(await ul.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        // a state badge (icon and words, not colour alone); customers and backups without a run have none
        if (pfad === "/apps" || pfad === "/server") {
          await expect(li.locator("svg").first()).toBeVisible();
          await expect(li.locator("div").first().locator("> :nth-child(2)")).toHaveText(/\S/);
        }
        await pruefen(page);
        // by keyboard the first link takes the focus, and the entry shows the ring
        await page.keyboard.press("Tab");
        for (
          let n = 0;
          n < 40 && !(await li.getByRole("link").evaluate((el) => el === document.activeElement));
          n++
        )
          await page.keyboard.press("Tab");
        await expect(li.getByRole("link")).toBeFocused();
        const ring = await li.evaluate((el) => {
          const c = getComputedStyle(el);
          return [c.outlineStyle, c.outlineWidth];
        });
        expect(ring).toEqual(["solid", "2px"]);
        // a tap at the right edge, far from the name, opens the page
        await li.click({ position: { x: (box?.width ?? 2) - 4, y: 4 } });
        await expect(page).toHaveURL(ziel);
      });
    }

    test("the list gives way to the table at 768 px @phone", async ({ page }) => {
      await installationAnlegen(page.request);
      await page.goto("/apps");
      await page.setViewportSize({ width: 767, height: 1024 });
      await expect(page.getByRole("list", { name: "Apps", exact: true })).toBeVisible();
      const tabelle = page.getByRole("region", { name: "Apps", exact: true });
      await expect(tabelle).toBeHidden();
      await page.setViewportSize({ width: 768, height: 1024 });
      await expect(tabelle).toBeVisible();
      await expect(page.getByRole("list", { name: "Apps", exact: true })).toHaveCount(0);
    });

    test("the apps grouped by customer have a heading and a list each @phone", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const i = await installationAnlegen(page.request);
      await page.goto("/apps");
      await page.getByRole("button", { name: "nach Kunde" }).click();
      const gruppe = page.getByRole("heading", { level: 2, name: i.kunde.name });
      await expect(gruppe).toBeVisible();
      await expect(page.getByRole("list", { name: i.kunde.name })).toBeVisible();
      await pruefen(page);
    });

    test("an empty search leaves no list of customers @phone", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/kunden");
      await page.getByRole("searchbox", { name: "Kunden suchen" }).fill("zzz-gibt-es-nicht");
      await expect(page.getByRole("paragraph").filter({ hasText: "Keine Kunden." })).toBeVisible();
      await expect(page.getByRole("list", { name: "Alle Kunden" })).toHaveCount(0);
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
