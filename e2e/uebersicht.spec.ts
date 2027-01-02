import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { serverMeldet } from "./hilfen/melden.ts";

test.use({ locale: "de-DE" });

const ohneBefund = async (page: Page) => {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
};

test.describe("the overview", { tag: "@phone" }, () => {
  test("says whether anything needs you", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: /^(Alles läuft|Noch nichts zu beobachten|\d+ (Ding|Dinge|Dienst|Dienste) .+)$/,
      }),
    ).toBeVisible();
  });

  test("shows what a server reports, and its page names version, backup and server", async ({
    page,
  }) => {
    const { server, instanz } = await serverMeldet(page.request);
    await page.goto("/");
    const zeile = page
      .locator("#server")
      .locator("tr, li")
      .filter({ hasText: server, visible: true });
    await expect(zeile).toContainText("Bitte prüfen");
    await expect(zeile).toContainText("Platte: 91 % belegt");
    await page.getByRole("link", { name: instanz }).filter({ visible: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: instanz })).toBeVisible();
    const main = page.locator("main");
    for (const text of ["1.2.3", server, "3,0 GB", "Diesen Dienst meldet sein Server."])
      await expect(main).toContainText(text);
    await ohneBefund(page);
  });

  test("a stopped app is named on its service's page", async ({ page }) => {
    const { instanz } = await serverMeldet(page.request, { zustand: "gestoppt" });
    await page.goto("/");
    await page.getByRole("link", { name: instanz }).filter({ visible: true }).click();
    await expect(page.locator("main")).toContainText("App ist gestoppt");
  });
});

test("a service entered by hand is added, changed and removed", async ({ page }) => {
  const kennung = randomUUID().slice(0, 8);
  await page.goto("/");
  await page.getByRole("button", { name: "Dienst beobachten" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(`Wiki ${kennung}`);
  await dialog.getByLabel("Adresse").fill(`https://wiki-${kennung}.example.org`);
  await ohneBefund(page);
  await dialog.getByRole("button", { name: "Beobachten" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("link", { name: `Wiki ${kennung}` }).click();
  await expect(page.locator("main")).toContainText("Noch nicht geprüft");

  await page.getByRole("button", { name: "Ändern" }).click();
  await dialog.getByLabel("Name").fill(`Handbuch ${kennung}`);
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Handbuch ${kennung}`);

  await page.getByRole("button", { name: "Entfernen" }).click();
  await dialog.getByRole("button", { name: "Entfernen" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("region", { name: "Dienste" })).toBeVisible();
  await expect(page.getByText(`Handbuch ${kennung}`)).toHaveCount(0);

  await page.goto("/protokoll?tab=aenderungen");
  await expect(page.getByRole("row", { name: /dienst\.entfernen/ }).first()).toBeVisible();
});

test("a server is added with a token shown once, renewed and removed", async ({ page }) => {
  const name = `Neuer Server ${randomUUID().slice(0, 8)}`;
  await page.goto("/einstellungen");
  await page.getByRole("button", { name: "Server hinzufügen" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  const token = await dialog.getByLabel("Token").inputValue();
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  await expect(dialog.getByLabel("Adresse für die Meldung")).toHaveValue(/\/api\/v1\/meldung$/);
  await ohneBefund(page);
  await dialog.getByRole("button", { name: "Fertig" }).click();
  await expect(page.getByRole("row", { name })).toContainText("Noch keine Meldung");
  await page.reload();
  await expect(page.getByRole("row", { name })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(token);

  await page.getByRole("button", { name: `Neues Token für ${name}` }).click();
  await dialog.getByRole("button", { name: "Neues Token" }).click();
  await expect(dialog.getByLabel("Token")).not.toHaveValue(token);
  await dialog.getByRole("button", { name: "Fertig" }).click();

  await page.getByRole("button", { name: `${name} entfernen` }).click();
  await dialog.getByRole("button", { name: "Entfernen" }).click();
  await expect(page.getByRole("row", { name })).toHaveCount(0);
});
