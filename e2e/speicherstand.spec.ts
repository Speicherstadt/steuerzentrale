import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

test.use({ locale: "de-DE" });

// Issue #96: the save state and the save bar of the settings' forms, and the question before
// leaving with unsaved changes (DESIGN.md, "Speicherstand"), against the real Zentrale. The zone
// and token are the ones the stand-in of Cloudflare accepts (see adressen.spec.ts).
const DOMAIN = "apps.e2e.test";
// never saved (the projects share one operator), so a fill is a change and Verwerfen has a state to go back to
const NEU = "verworfen.e2e.test";
const ZONE = "0123456789abcdef0123456789abcdef";
const TOKEN = "cf-test-token-3f9a2c7e1b5d4a6f8e0c2b4d";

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

const dnsOeffnen = async (page: Page) => {
  await page.goto("/einstellungen?tab=dns");
  const karte = page.locator("section", { has: page.getByRole("heading", { name: "DNS" }) });
  await expect(karte.getByRole("status")).toContainText("Alle Änderungen gespeichert");
  return karte;
};

test.describe("the save state", { tag: "@phone" }, () => {
  test("asks before leaving with changes; 'Weiter bearbeiten' stays, 'Verwerfen' goes", async ({
    page,
  }) => {
    const karte = await dnsOeffnen(page);
    await karte.getByLabel("Domain").fill(NEU);
    await expect(karte.getByRole("status")).toContainText("Ungespeicherte Änderungen");
    await ohneBefund(page);
    const link = page.getByRole("link", { name: /Backup-Ziel/ });
    await link.click();
    const dialog = page.getByRole("dialog", { name: "Änderungen verwerfen?" });
    await expect(dialog).toContainText("Deine Änderungen an „DNS“ sind noch nicht gespeichert.");
    await expect(dialog.getByRole("button", { name: "Weiter bearbeiten" })).toBeFocused();
    await ohneBefund(page, "dialog");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/tab=dns/);
    await expect(karte.getByLabel("Domain")).toHaveValue(NEU);
    await expect(link).toBeFocused();
    await link.click();
    await dialog.getByRole("button", { name: "Verwerfen" }).click();
    await expect(page).toHaveURL(/tab=backup/);
    await expect(page.getByRole("heading", { name: "Backup", exact: true })).toBeVisible();
    await page.getByRole("link", { name: /Adressen und DNS/ }).click();
    await expect(page.getByLabel("Domain")).not.toHaveValue(NEU);
  });

  test("saves, asks nothing after, and keeps the values over a reload; the token stays empty", async ({
    page,
  }) => {
    const karte = await dnsOeffnen(page);
    await karte.getByLabel("Domain").fill(DOMAIN);
    await karte.getByLabel("Zone-ID").fill(ZONE);
    await karte.getByLabel("API-Token").fill(TOKEN);
    await karte.getByRole("button", { name: "Speichern" }).click();
    await expect(karte.getByRole("status")).toContainText("Alle Änderungen gespeichert");
    await ohneBefund(page);
    await page.getByRole("link", { name: /Backup-Ziel/ }).click();
    await expect(page).toHaveURL(/tab=backup/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.goto("/einstellungen?tab=dns");
    await expect(page.getByLabel("Domain")).toHaveValue(DOMAIN);
    await expect(page.getByLabel("API-Token")).toHaveValue("");
  });

  test("keeps the input on a failure and saves on 'Erneut versuchen'", async ({ page }) => {
    const karte = await dnsOeffnen(page);
    await page.route("**/api/v1/dns", (r) =>
      r.request().method() === "PUT" ? r.abort() : r.continue(),
    );
    await karte.getByLabel("Domain").fill(DOMAIN);
    await karte.getByLabel("Zone-ID").fill(ZONE);
    await karte.getByLabel("API-Token").fill(TOKEN);
    await karte.getByRole("button", { name: "Speichern" }).click();
    const alarm = karte.getByRole("alert").filter({ hasText: "Speichern fehlgeschlagen:" });
    await expect(alarm).toContainText("Deine Eingaben sind noch da.");
    await expect(karte.getByLabel("Domain")).toHaveValue(DOMAIN);
    await ohneBefund(page);
    await page.unroute("**/api/v1/dns");
    await karte.getByRole("button", { name: "Erneut versuchen" }).click();
    await expect(karte.getByRole("status")).toContainText("Alle Änderungen gespeichert");
    await expect(alarm).toBeHidden();
  });
});

test.describe("the save bar", { tag: "@phone" }, () => {
  test("sticks to the window's foot with 44 px buttons and covers no field", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "phone", "the touch size is for a coarse pointer");
    await page.setViewportSize({ width: 375, height: 480 });
    await page.goto("/einstellungen?tab=melden");
    const verwerfen = page.getByRole("button", { name: "Verwerfen" });
    const speichern = page.getByRole("button", { name: "Speichern" });
    await expect(verwerfen).toBeVisible();
    const [v, s] = [await verwerfen.boundingBox(), await speichern.boundingBox()];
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
});

test.describe("on a phone", { tag: "@phone" }, () => {
  test("a field stays above the tall bar of an error", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "the phone's width makes the bar tall");
    await page.setViewportSize({ width: 375, height: 480 });
    await page.route("**/api/v1/backup-ziel", (r) =>
      r.request().method() === "PUT" ? r.abort() : r.continue(),
    );
    await page.goto("/einstellungen?tab=backup");
    await page.getByLabel("Endpunkt").fill("https://s3.e2e.test");
    await page.getByLabel("Bucket").fill("e2e-bucket-hoch");
    await page.getByLabel("Access Key des Admins").fill("admin");
    await page.getByLabel("Secret Key des Admins").fill("geheim-geheim");
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Speichern fehlgeschlagen:" }),
    ).toBeVisible();
    await page.evaluate(() => scrollTo(0, 0)); // so Tab has to scroll down to the field
    await page.getByLabel("Endpunkt").focus();
    await perTabUeberLeiste(page, "Access Key des Admins");
  });

  test("the question stacks its buttons, 'Weiter bearbeiten' on top, 44 px high", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "phone", "the stacked layout is the phone's");
    const karte = await dnsOeffnen(page);
    await karte.getByLabel("Domain").fill(NEU);
    await page.getByRole("link", { name: /Backup-Ziel/ }).click();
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

test("the browser asks before a tab with changes closes", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the browser's own question, once");
  const karte = await dnsOeffnen(page);
  await karte.getByLabel("Domain").click();
  await karte.getByLabel("Domain").fill("andere.example.de");
  const typen: string[] = [];
  page.on("dialog", (d) => {
    typen.push(d.type());
    void d.dismiss();
  });
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => typen).toEqual(["beforeunload"]);
});

test("a clean form closes without the browser's question", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the browser's own question, once");
  await dnsOeffnen(page);
  const typen: string[] = [];
  page.on("dialog", (d) => {
    typen.push(d.type());
    void d.dismiss();
  });
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => page.isClosed()).toBe(true);
  expect(typen).toEqual([]);
});
