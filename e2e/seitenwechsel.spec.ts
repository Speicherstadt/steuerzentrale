import { expect, type Page, test } from "@playwright/test";

test.use({ locale: "de-DE" });

/** Holds every request to `ziel` until the returned function is called */
const anhalten = async (page: Page, ziel: RegExp) => {
  let weiter = () => {};
  const frei = new Promise<void>((fertig) => {
    weiter = fertig;
  });
  await page.route(ziel, async (route) => {
    await frei;
    await route.continue();
  });
  return weiter;
};

const zuBereich = async (page: Page, name: string) => {
  const knopf = page.getByRole("button", { name: "Navigation", exact: true });
  if (await knopf.isVisible()) await knopf.click();
  await page.getByRole("link", { name, exact: true }).filter({ visible: true }).click();
};

const titel = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

// Issue 86
test.describe("a change of page", { tag: "@phone" }, () => {
  test("takes the page before away while the code of the next is on its way", async ({ page }) => {
    await page.goto("/");
    await expect(titel(page, "Übersicht")).toBeVisible();
    const weiter = await anhalten(page, /\/assets\/protokoll\w*[-.]/);
    await zuBereich(page, "Protokoll");
    await expect(page.locator("main")).toHaveText("Lädt …");
    await expect(page.getByRole("banner")).toContainText("Protokoll");
    weiter();
    await expect(titel(page, "Protokoll")).toBeVisible();
  });

  test("asks for the session once, not before every page", async ({ page }) => {
    const fragen: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/v1/einrichtung")) fragen.push(r.url());
    });
    await page.goto("/");
    await expect(titel(page, "Übersicht")).toBeVisible();
    for (const name of ["Protokoll", "Einstellungen", "Übersicht"]) {
      await zuBereich(page, name);
      await expect(titel(page, name)).toBeVisible();
    }
    expect(fragen).toHaveLength(1);
  });

  test("opening the app shows no loading state before the session is known", async ({ page }) => {
    const weiter = await anhalten(page, /\/api\/v1\/einrichtung$/);
    const gefragt = page.waitForRequest(/\/api\/v1\/einrichtung$/);
    await page.goto("/protokoll");
    await gefragt;
    // longer than the 100 ms after which a change of page says that it is loading
    await page.waitForTimeout(500);
    await expect(page.locator("#root")).toHaveText("");
    weiter();
    await expect(titel(page, "Protokoll")).toBeVisible();
  });
});
