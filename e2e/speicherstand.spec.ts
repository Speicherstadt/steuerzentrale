import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

test.use({ locale: "de-DE" });

// The save state and the save bar of the settings' form, and the question before leaving with
// unsaved changes (DESIGN.md, "Speicherstand"). Nothing is saved here: the projects share one
// operator, and saving is benachrichtigungen.spec.ts's.
const NEU = "verworfen.e2e.test";

/** No finding of axe, in the light and the dark scheme */
const ohneBefund = async (page: Page, nur?: string) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    // the colour change would be measured half way, the buttons fade (transition-colors)
    await page.addStyleTag({ content: "*, *::before { transition: none !important; }" });
    // `nur`: with a dialog open, the page behind it lies under the backdrop, which axe cannot weigh
    const axe = nur ? new AxeBuilder({ page }).include(nur) : new AxeBuilder({ page });
    expect((await axe.analyze()).violations).toEqual([]);
  }
};

/** Tab to the field (a time field has several stops), then wait for its foot to be above the bar */
const perTabUeberLeiste = async (page: Page, name: string) => {
  const feld = page.getByLabel(name, { exact: true });
  for (let i = 0; i < 6 && !(await feld.evaluate((el) => el === document.activeElement)); i++)
    await page.keyboard.press("Tab");
  await expect(feld).toBeFocused();
  const leiste = page.locator("[data-speicherleiste]");
  // the scroll settles a moment after the focus moves
  await expect
    .poll(async () => {
      const [f, l] = [await feld.boundingBox(), await leiste.boundingBox()];
      return (f?.y ?? 0) + (f?.height ?? 0) <= (l?.y ?? 0);
    })
    .toBe(true);
};

const oeffnen = async (page: Page) => {
  await page.goto("/einstellungen?tab=melden");
  const karte = page.locator("section", {
    has: page.getByRole("heading", { name: "Benachrichtigungen" }),
  });
  await expect(karte.getByLabel("SMTP-Server")).toBeVisible();
  return karte;
};

test.describe("the save state", { tag: "@phone" }, () => {
  test("asks before leaving with changes; 'Weiter bearbeiten' stays, 'Verwerfen' goes", async ({
    page,
  }) => {
    const karte = await oeffnen(page);
    await karte.getByLabel("SMTP-Server").fill(NEU);
    await expect(karte.getByText("Ungespeicherte Änderungen")).toBeVisible();
    await ohneBefund(page);
    const link = page
      .getByRole("navigation", { name: "Abschnitte der Einstellungen" })
      .getByRole("link", { name: /Konten/ });
    await link.click();
    const dialog = page.getByRole("dialog", { name: "Änderungen verwerfen?" });
    await expect(dialog.getByRole("button", { name: "Weiter bearbeiten" })).toBeFocused();
    await ohneBefund(page, "dialog");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/tab=melden/);
    await expect(karte.getByLabel("SMTP-Server")).toHaveValue(NEU);
    await expect(link).toBeFocused();
    await link.click();
    await dialog.getByRole("button", { name: "Verwerfen" }).click();
    await expect(page).toHaveURL(/tab=konten/);
  });

  test("keeps the input on a failure", async ({ page }) => {
    const karte = await oeffnen(page);
    await page.route("**/api/v1/benachrichtigungen", (r) =>
      r.request().method() === "PUT" ? r.abort() : r.continue(),
    );
    await karte.getByLabel("SMTP-Server").fill(NEU);
    await karte.getByLabel("Port").fill("587");
    await karte.getByLabel("Absender").fill("zentrale@betreiber.test");
    await karte.getByRole("button", { name: "Speichern" }).click();
    const alarm = karte.getByRole("alert").filter({ hasText: "Speichern fehlgeschlagen:" });
    await expect(alarm).toContainText("Deine Eingaben sind noch da.");
    await expect(karte.getByLabel("SMTP-Server")).toHaveValue(NEU);
    await expect(karte.getByRole("button", { name: "Erneut versuchen" })).toBeVisible();
    await ohneBefund(page);
  });
});

test.describe("on a phone", { tag: "@phone" }, () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "the touch size is for a coarse pointer");
    await page.setViewportSize({ width: 375, height: 480 });
  });

  test("the bar sticks to the window's foot with 44 px buttons and covers no field", async ({
    page,
  }) => {
    await oeffnen(page);
    const [v, s] = [
      await page.getByRole("button", { name: "Verwerfen" }).boundingBox(),
      await page.getByRole("button", { name: "Speichern" }).boundingBox(),
    ];
    expect(v?.height).toBeGreaterThanOrEqual(44);
    expect(s?.height).toBeGreaterThanOrEqual(44);
    expect((s?.x ?? 0) - ((v?.x ?? 0) + (v?.width ?? 0))).toBeGreaterThanOrEqual(8);
    // the bar's foot is the window's foot (no safe area without viewport-fit=cover: 0)
    const leiste = await page.locator("[data-speicherleiste]").boundingBox();
    expect(Math.abs((leiste?.y ?? 0) + (leiste?.height ?? 0) - 480)).toBeLessThanOrEqual(1);
    // Tab from field to field to the last ones: each stays above the bar, not under it
    await page.getByLabel("Benutzer").focus();
    for (const name of ["Passwort", "Ruhezeit von", "Ruhezeit bis"])
      await perTabUeberLeiste(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });

  test("the question stacks its buttons, 'Weiter bearbeiten' on top, 44 px high", async ({
    page,
  }) => {
    const karte = await oeffnen(page);
    await karte.getByLabel("SMTP-Server").fill(NEU);
    await page.getByRole("link", { name: /Konten/ }).click();
    const dialog = page.getByRole("dialog", { name: "Änderungen verwerfen?" });
    const [bleiben, gehen] = [
      await dialog.getByRole("button", { name: "Weiter bearbeiten" }).boundingBox(),
      await dialog.getByRole("button", { name: "Verwerfen" }).boundingBox(),
    ];
    expect(bleiben?.height).toBeGreaterThanOrEqual(44);
    expect(gehen?.height).toBeGreaterThanOrEqual(44);
    expect(bleiben?.y).toBeLessThan(gehen?.y ?? 0);
    expect(bleiben?.x).toBe(gehen?.x);
  });
});

for (const geaendert of [true, false])
  test(`the browser ${geaendert ? "asks" : "does not ask"} before a tab closes ${geaendert ? "with" : "without"} changes`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "the browser's own question, once");
    const karte = await oeffnen(page);
    await karte.getByLabel("SMTP-Server").click();
    if (geaendert) await karte.getByLabel("SMTP-Server").fill("andere.example.org");
    const typen: string[] = [];
    page.on("dialog", (d) => {
      typen.push(d.type());
      void d.dismiss();
    });
    await page.close({ runBeforeUnload: true });
    if (geaendert) await expect.poll(() => typen).toEqual(["beforeunload"]);
    else await expect.poll(() => page.isClosed()).toBe(true);
    expect(typen).toHaveLength(geaendert ? 1 : 0);
  });
