import { expect, test } from "@playwright/test";
import { installationAnlegen, neuerHost } from "./hilfen/installationen.ts";
import { kundeAnlegen } from "./hilfen/kunden.ts";
import {
  eindeutig,
  feld,
  kuerzel,
  laeuft,
  oeffnen,
  palette,
  stabil,
  zeilen,
} from "./hilfen/palette.ts";

test.use({ locale: "de-DE" });

// The palette (issue 102, DESIGN.md "Kommandopalette") against the real Zentrale with the first
// owner's session: it opens with Ctrl+K or ⌘K, finds pages, apps, servers, customers and says what
// it cannot read. It writes nothing. Every name has a random part, as all specs share one Zentrale.

test.describe("Kommandopalette", () => {
  test("opens and closes with the shortcut and gives the focus back", async ({ page }) => {
    await page.goto("/");
    const suchen = page.locator("aside").getByRole("button", { name: "Suchen" });
    await suchen.focus();
    await oeffnen(page);
    await expect(feld(page)).toHaveValue("");
    await page.keyboard.press("Escape");
    await expect(palette(page)).toBeHidden();
    await expect(suchen).toBeFocused();
    await kuerzel(page);
    await expect(palette(page)).toBeVisible();
    await kuerzel(page);
    await expect(palette(page)).toBeHidden();
  });

  test("takes Cmd+K on a Mac, whose Chromium names its platform macOS, and not Ctrl+K", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "userAgentData", { value: { platform: "macOS" } });
    });
    await page.goto("/");
    await page.locator("dialog[aria-label='Suche']").waitFor({ state: "attached" });
    await expect(page.locator("aside").getByRole("button", { name: "Suchen" })).toContainText("⌘K");
    await page.keyboard.press("Control+k");
    await expect(palette(page)).toBeHidden();
    await page.keyboard.press("Meta+k");
    await expect(feld(page)).toBeFocused();
  });

  test("opens from inside a field and returns to it with its text", async ({ page }) => {
    await page.goto("/apps");
    const liste = page.locator("main").getByRole("searchbox");
    await liste.fill("abc");
    await oeffnen(page);
    await page.keyboard.press("Escape");
    await expect(liste).toBeFocused();
    await expect(liste).toHaveValue("abc");
  });

  test("leaves the shortcut to a dialog that is open", async ({ page }) => {
    await page.goto("/server");
    await page.getByRole("button", { name: "Server hinzufügen" }).click();
    const dialog = page.getByRole("dialog", { name: "Server hinzufügen" });
    await expect(dialog).toBeVisible();
    await kuerzel(page);
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => document.activeElement?.closest("dialog")?.open)).toBe(true);
  });

  test("shows one trigger per width: the field in the sidebar from 768 px, the icon below", async ({
    page,
  }) => {
    await page.goto("/");
    for (const breite of [1440, 768]) {
      await page.setViewportSize({ width: breite, height: 900 });
      const feldKnopf = page.locator("aside").getByRole("button", { name: "Suchen" });
      await expect(feldKnopf).toBeVisible();
      await expect(feldKnopf).toContainText(/Strg\+K|⌘K/);
      await expect(feldKnopf).toHaveAttribute("aria-keyshortcuts", /^(Control|Meta)\+K$/);
      await expect(page.getByRole("button", { name: "Suchen" })).toHaveCount(1);
      await feldKnopf.click();
      await expect(feld(page)).toBeFocused();
      await page.keyboard.press("Escape");
    }
    await page.setViewportSize({ width: 767, height: 900 });
    const kopf = page.locator("header").getByRole("button", { name: "Suchen" });
    await expect(kopf).toBeVisible();
    await expect(page.getByRole("button", { name: "Suchen" })).toHaveCount(1);
    const box = await kopf.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await kopf.click();
    await expect(feld(page)).toBeFocused();
  });

  test("finds a customer, a server and an app, each under its group", async ({ page }) => {
    const i = await installationAnlegen(page.request, neuerHost("palette"));
    try {
      await page.goto("/");
      await oeffnen(page);
      await feld(page).fill(eindeutig(i.kunde.name));
      await expect(palette(page).getByRole("group", { name: "Kunden" })).toContainText(
        i.kunde.name,
      );
      await feld(page).fill(eindeutig(i.agent.name));
      await expect(palette(page).getByRole("group", { name: "Server" })).toContainText(
        i.agent.name,
      );
      await feld(page).fill(i.host);
      await expect(palette(page).getByRole("group", { name: "Apps" })).toContainText(i.kunde.name);
      // a query that hits in two groups shows both, in the fixed order
      await feld(page).fill("server");
      const gruppen = palette(page).getByRole("group");
      await expect(gruppen.first()).toHaveAccessibleName("Seiten");
      const titel = await gruppen.evaluateAll((g) =>
        g.map(
          (x) =>
            document.getElementById(x.getAttribute("aria-labelledby") ?? "")?.textContent ?? "",
        ),
      );
      const ort = (name: string) => titel.findIndex((t) => t.startsWith(name));
      expect(ort("Server")).toBeGreaterThan(ort("Seiten"));
      expect(ort("Seiten")).toBe(0);
    } finally {
      i.agent.trennen();
    }
  });

  test("ignores case and umlauts", async ({ page }) => {
    const kunde = await kundeAnlegen(page.request, "Müller Bau");
    await page.goto("/");
    await oeffnen(page);
    for (const frage of ["mueller", "muller", "MÜLLER"]) {
      await feld(page).fill(`${frage} ${eindeutig(kunde.name)}`);
      await expect(zeilen(page).filter({ hasText: kunde.name })).toHaveCount(1);
    }
    await feld(page).fill("uebersicht");
    await expect(zeilen(page).filter({ hasText: "Übersicht" })).toHaveCount(1);
  });

  test("leads to the sections of the settings and lists the areas for an empty field", async ({
    page,
  }) => {
    await page.goto("/");
    await oeffnen(page);
    await expect(zeilen(page)).toHaveCount(8);
    await expect(palette(page).getByRole("group")).toHaveCount(1);
    await expect(feld(page)).not.toHaveAttribute("aria-activedescendant", /.+/);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/$/);
    await expect(palette(page)).toBeVisible();
    await feld(page).fill("einstellungen");
    await expect(zeilen(page)).toHaveCount(8);
    await feld(page).fill("backup");
    const ziel = zeilen(page).first();
    await expect(ziel).toHaveAccessibleName(/^Backup-Ziel,? Einstellungen$/);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/einstellungen\?tab=backup$/);
    await expect(palette(page)).toBeHidden();
  });

  test("works by keyboard: arrows around the list, page keys, caret keys, Tab, Enter", async ({
    page,
  }) => {
    await page.goto("/");
    await oeffnen(page);
    await feld(page).fill("a");
    const n = await stabil(page);
    expect(n).toBeGreaterThan(2);
    const aktiv = () => feld(page).getAttribute("aria-activedescendant");
    const idVon = (i: number) => zeilen(page).nth(i).getAttribute("id");
    expect(await aktiv()).toBe(await idVon(0));
    await page.keyboard.press("ArrowDown");
    expect(await aktiv()).toBe(await idVon(1));
    await expect(palette(page).locator('[aria-selected="true"]')).toHaveCount(1);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    expect(await aktiv()).toBe(await idVon(n - 1));
    await page.keyboard.press("ArrowDown");
    expect(await aktiv()).toBe(await idVon(0));
    await page.keyboard.press("PageDown");
    expect(await aktiv()).toBe(await idVon(n - 1));
    await page.keyboard.press("PageUp");
    expect(await aktiv()).toBe(await idVon(0));
    await page.keyboard.press("End");
    // Home and End stay with the text: they do not move the choice (the caret itself is the browser's)
    await page.keyboard.press("Home");
    expect(await aktiv()).toBe(await idVon(0));
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.closest("dialog")?.ariaLabel)).toBe(
      "Suche",
    );
    await feld(page).fill("kunden");
    await feld(page).press("Enter");
    await expect(page).toHaveURL(/\/kunden$/);
    await expect(palette(page)).toBeHidden();
    await expect(page.locator("#inhalt")).toBeFocused();
  });

  test("answers the pointer without taking the focus, and a click opens", async ({ page }) => {
    await page.goto("/");
    await oeffnen(page);
    const dritte = zeilen(page).nth(2);
    await dritte.hover();
    await expect(dritte).toHaveAttribute("aria-selected", "true");
    await page.mouse.down();
    await expect(feld(page)).toBeFocused();
    await page.mouse.up();
    await expect(page).toHaveURL(/\/server$/);
  });

  test("shows long names whole and never scrolls sideways", async ({ page }) => {
    const lang = await kundeAnlegen(page.request, "A".repeat(150));
    const worte = await kundeAnlegen(
      page.request,
      Array.from({ length: 5 }, () => "Donaudampfschifffahrtsgesellschaft").join(" "),
    );
    await page.goto("/");
    await oeffnen(page);
    for (const kunde of [lang, worte]) {
      await feld(page).fill(eindeutig(kunde.name));
      const zeile = zeilen(page).filter({ hasText: eindeutig(kunde.name) });
      await expect(zeile).toHaveCount(1);
      expect(((await zeile.textContent()) ?? "").replace(/\s+/g, " ")).toContain(kunde.name);
      const [d, z] = await Promise.all([palette(page).boundingBox(), zeile.boundingBox()]);
      expect(z?.x).toBeGreaterThanOrEqual(d?.x ?? 0);
      expect((z?.x ?? 0) + (z?.width ?? 0)).toBeLessThanOrEqual((d?.x ?? 0) + (d?.width ?? 0) + 1);
      expect(await palette(page).evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    }
  });

  test("says when nothing is found", async ({ page }) => {
    await page.goto("/");
    await oeffnen(page);
    await feld(page).fill("zzzqq");
    await expect(palette(page).getByRole("status")).toContainText(
      "Keine Treffer für „zzzqq“. Versuche einen kürzeren Namen.",
    );
    await expect(palette(page).getByRole("listbox")).toHaveCount(0);
    await expect(feld(page)).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/$/);
  });

  test("names a source that fails, keeps the pages, and loads it again", async ({ page }) => {
    const kunde = await kundeAnlegen(page.request, "Praxis Fehler");
    await page.route("**/api/v1/kunden", (r) => r.fulfill({ status: 500, json: { fehler: "x" } }));
    await page.goto("/");
    await oeffnen(page);
    // both lists read the customers: wait until both failed, or one still under way fails after the retry
    await expect(palette(page).getByRole("alert")).toContainText("Apps, Server und Kunden");
    await feld(page).fill("server");
    await expect(
      zeilen(page)
        .filter({ hasText: /^Server/ })
        .first(),
    ).toBeVisible();
    await page.unroute("**/api/v1/kunden");
    const neu = page.waitForResponse((r) => r.url().endsWith("/api/v1/kunden") && r.ok());
    await palette(page).getByRole("button", { name: "Erneut laden" }).click();
    await neu;
    await expect(palette(page).getByRole("alert")).toHaveCount(0);
    await expect(feld(page)).toBeFocused();
    await feld(page).fill(eindeutig(kunde.name));
    await expect(zeilen(page).filter({ hasText: kunde.name })).toHaveCount(1);
  });

  test("replaces an open menu", async ({ page }) => {
    const i = await installationAnlegen(page.request, neuerHost("laeuft"));
    try {
      await laeuft(page.request, i.installationId);
      await page.goto(`/apps/${i.installationId}`);
      await page.getByRole("button", { name: "Mehr …" }).click();
      await expect(page.getByRole("menuitem").first()).toBeVisible();
      await kuerzel(page);
      await expect(feld(page)).toBeFocused();
      await expect(page.getByRole("menuitem")).toHaveCount(0);
    } finally {
      i.agent.trennen();
    }
  });
});
