import AxeBuilder from "@axe-core/playwright";
import { type APIRequestContext, expect, type Page } from "@playwright/test";

// What the specs of the palette share (issue 102): the open palette, its shortcut and its waits.
export const palette = (page: Page) => page.getByRole("dialog", { name: "Suche" });
export const feld = (page: Page) => palette(page).getByRole("combobox");
export const zeilen = (page: Page) => palette(page).getByRole("option");

/**
 * The shortcut the page itself expects: ⌘K where it takes the platform for a Mac, else Ctrl+K.
 * Playwright's "ControlOrMeta" follows the host, but a Desktop Chrome pretends to be Windows.
 */
export const kuerzel = async (page: Page) => {
  // the shell, and with it the palette, renders after the page loaded
  await page.locator("dialog[aria-label='Suche']").waitFor({ state: "attached" });
  const mac = await page.evaluate(() => {
    const n = navigator as Navigator & { userAgentData?: { platform?: string } };
    return /mac|iphone|ipad/i.test(n.userAgentData?.platform ?? n.platform);
  });
  await page.keyboard.press(mac ? "Meta+k" : "Control+k");
};

export const oeffnen = async (page: Page) => {
  await kuerzel(page);
  await expect(feld(page)).toBeFocused();
};

/** The part of a name that no other test shares */
export const eindeutig = (name: string) => name.split(" ").at(-1) ?? name;

export const ohneBefund = async (page: Page) => {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
};

/** Until the installation runs and every job of it is done */
export const laeuft = (request: APIRequestContext, id: string) =>
  expect
    .poll(
      async () => {
        const s = (await (await request.get(`/api/v1/installationen/${id}`)).json()) as {
          zustand: string;
          auftraege: { zustand: string }[];
        };
        return s.zustand === "laeuft" && s.auftraege.every((a) => a.zustand === "erfolgreich");
      },
      { timeout: 20_000 },
    )
    .toBe(true);

/** The number of rows once the lists have arrived and it stopped changing */
export const stabil = async (page: Page) => {
  // the field is busy while a list or a manifest is read; counting before that misses rows
  await expect(feld(page)).not.toHaveAttribute("aria-busy", "true");
  let zuletzt = -1;
  await expect
    .poll(
      async () => {
        const n = await zeilen(page).count();
        const gleich = n === zuletzt;
        zuletzt = n;
        return gleich;
      },
      { intervals: [300] },
    )
    .toBe(true);
  return zuletzt;
};

/** The requests that change something, from now on */
export const schreibende = (page: Page) => {
  const liste: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/") && r.method() !== "GET") liste.push(`${r.method()} ${r.url()}`);
  });
  return liste;
};
