import { expect, test } from "@playwright/test";
import {
  installationAnlegen,
  mitNurLesen,
  neuerHost,
  ohneNeustart,
} from "./hilfen/installationen.ts";
import {
  eindeutig,
  feld,
  laeuft,
  oeffnen,
  palette,
  schreibende,
  zeilen,
} from "./hilfen/palette.ts";

test.use({ locale: "de-DE" });

// The actions of the palette (issue 102): a hit opens the dialog of the page and writes nothing. The
// member's side ("Nur lesen" is the owner's) is in apps/web/src/rahmen/palette-aktionen.test.tsx:
// there is no second session here.

test.describe("Kommandopalette, Aktionen", () => {
  test("a hit for an action opens the dialog of the page and writes nothing", async ({ page }) => {
    const i = await installationAnlegen(page.request, neuerHost("laeuft"));
    try {
      await laeuft(page.request, i.installationId);
      await page.goto("/");
      const schreibend = schreibende(page);
      await oeffnen(page);
      await feld(page).fill(`neustart ${eindeutig(i.kunde.name)}`);
      const zeile = zeilen(page).filter({ hasText: "Neustart" });
      await expect(zeile).toHaveCount(1);
      await expect(zeile).toContainText(i.kunde.name);
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(new RegExp(`/apps/${i.installationId}$`));
      const neustart = page.getByRole("dialog", { name: "Neustart" });
      await expect(neustart).toBeVisible();
      await neustart.getByRole("button", { name: "Abbrechen" }).click();
      await expect(neustart).toBeHidden();
      expect(schreibend).toEqual([]);
      const auftraege = async () =>
        (
          (await (await page.request.get(`/api/v1/installationen/${i.installationId}`)).json()) as {
            auftraege: unknown[];
          }
        ).auftraege.length;
      const davor = await auftraege();
      await page.reload();
      await expect(page.getByRole("dialog", { name: "Neustart" })).toHaveCount(0);
      await page.goBack();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole("dialog", { name: "Neustart" })).toHaveCount(0);
      expect(await auftraege()).toBe(davor);
      // the counter-check: only "Ausführen" writes, and it does once
      await page.goto(`/apps/${i.installationId}`);
      await page.getByRole("button", { name: "Neustart" }).click();
      await page
        .getByRole("dialog", { name: "Neustart" })
        .getByRole("button", { name: "Ausführen" })
        .click();
      await expect.poll(() => schreibend.length).toBe(1);
    } finally {
      i.agent.trennen();
    }
  });

  test("offers the log excerpt and 'Nur lesen' to the owner, still without a request", async ({
    page,
  }) => {
    const i = await installationAnlegen(page.request, neuerHost("laeuft"), mitNurLesen());
    try {
      await laeuft(page.request, i.installationId);
      await page.goto("/");
      const schreibend = schreibende(page);
      await oeffnen(page);
      await feld(page).fill(`log ${eindeutig(i.kunde.name)}`);
      // the actions arrive after the manifest was read: until then the first hit is the app
      await expect(zeilen(page).filter({ hasText: "Log-Auszug" })).toHaveCount(1);
      await page.keyboard.press("Enter");
      const log = page.getByRole("dialog", { name: "Log-Auszug" });
      await expect(log).toBeVisible();
      await expect(log.getByRole("button", { name: "Anfordern" })).toBeVisible();
      await log.getByText("Schließen", { exact: true }).click();
      await oeffnen(page);
      await feld(page).fill(`nur lesen ${eindeutig(i.kunde.name)}`);
      await expect(zeilen(page).filter({ hasText: "Nur lesen" })).toHaveCount(1);
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog", { name: "Nur lesen" })).toBeVisible();
      expect(schreibend).toEqual([]);
    } finally {
      i.agent.trennen();
    }
  });

  test("leaves out an action the manifest does not offer", async ({ page }) => {
    const i = await installationAnlegen(page.request, neuerHost("laeuft"), ohneNeustart());
    try {
      await laeuft(page.request, i.installationId);
      await page.goto("/");
      await oeffnen(page);
      await feld(page).fill(`neustart ${eindeutig(i.kunde.name)}`);
      await expect(palette(page).getByRole("status")).toContainText("Keine Treffer");
      await feld(page).fill(`log ${eindeutig(i.kunde.name)}`);
      await expect(zeilen(page).filter({ hasText: "Log-Auszug" })).toHaveCount(1);
    } finally {
      i.agent.trennen();
    }
  });

  test("an address with an action the page does not offer says why, and one it does not know says nothing", async ({
    page,
  }) => {
    const i = await installationAnlegen(page.request, neuerHost("laeuft"), ohneNeustart());
    try {
      await laeuft(page.request, i.installationId);
      await page.goto(`/apps/${i.installationId}?aktion=neustart`);
      await expect(page.getByRole("status").filter({ hasText: "nicht an" })).toContainText(
        "bietet „Neustart“ nicht an.",
      );
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp(`/apps/${i.installationId}$`));
      await page.goto(`/apps/${i.installationId}?aktion=xyz`);
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.getByText("Aktion nicht möglich")).toHaveCount(0);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    } finally {
      i.agent.trennen();
    }
  });

  test("opens the dialog on the page of the same app without a reload", async ({ page }) => {
    const i = await installationAnlegen(page.request, neuerHost("laeuft"));
    try {
      await laeuft(page.request, i.installationId);
      await page.goto(`/apps/${i.installationId}`);
      await expect(page.locator("main h1")).toBeVisible();
      await page.evaluate(() => {
        (window as unknown as { marke: number }).marke = 1;
      });
      await oeffnen(page);
      await feld(page).fill(`neustart ${eindeutig(i.kunde.name)}`);
      await expect(zeilen(page).filter({ hasText: "Neustart" })).toHaveCount(1);
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog", { name: "Neustart" })).toBeVisible();
      expect(await page.evaluate(() => (window as unknown as { marke?: number }).marke)).toBe(1);
    } finally {
      i.agent.trennen();
    }
  });
});
