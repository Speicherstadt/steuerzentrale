import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { installationAnlegen, neuerHost } from "./hilfen/installationen.ts";
import { kundeAnlegen } from "./hilfen/kunden.ts";
import {
  eindeutig,
  feld,
  kuerzel,
  laeuft,
  oeffnen,
  ohneBefund,
  palette,
  schreibende,
  stabil,
  zeilen,
} from "./hilfen/palette.ts";

test.use({ locale: "de-DE" });

// How the palette looks (issue 102): no animation, no findings of axe, and the phone's full screen.

test.describe("Kommandopalette, Darstellung", () => {
  for (const reduziert of [false, true]) {
    test(`runs no animation${reduziert ? " with reduced motion" : ""}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: reduziert ? "reduce" : "no-preference" });
      await page.goto("/");
      await oeffnen(page);
      // the rows are made anew when the lists arrive: look at them after
      await stabil(page);
      for (const ziel of [palette(page), zeilen(page).first()]) {
        const stil = await ziel.evaluate((e) => {
          const s = getComputedStyle(e);
          return [s.animationName, s.transitionDuration];
        });
        // reduced motion shortens to a hair (1e-05s) instead of 0
        expect(stil[0]).toBe("none");
        expect(Number.parseFloat(stil[1] ?? "1")).toBeLessThan(0.001);
      }
    });
  }

  for (const schema of ["light", "dark"] as const) {
    test(`axe finds nothing in ${schema}`, async ({ page }) => {
      const kunde = await kundeAnlegen(page.request, "Praxis Axe");
      await page.emulateMedia({ colorScheme: schema });
      await page.goto("/");
      await oeffnen(page);
      await expect(zeilen(page)).toHaveCount(8);
      await ohneBefund(page);
      await feld(page).fill(eindeutig(kunde.name));
      await expect(zeilen(page).filter({ hasText: kunde.name })).toHaveCount(1);
      await ohneBefund(page);
      await feld(page).fill("a");
      await page.keyboard.press("ArrowDown");
      await ohneBefund(page);
      await feld(page).fill("zzzqq");
      await expect(palette(page).getByRole("status")).toContainText("Keine Treffer");
      await ohneBefund(page);
      await page.keyboard.press("Escape");
      await page.route("**/api/v1/kunden", (r) =>
        r.fulfill({ status: 500, json: { fehler: "x" } }),
      );
      await oeffnen(page);
      await expect(palette(page).getByRole("alert")).toBeVisible();
      await ohneBefund(page);
    });
  }
});

test.describe("Kommandopalette, lange Wörter", () => {
  for (const breite of [375, 1440]) {
    test(`breaks a long word of the status line at ${breite} px`, async ({ page }) => {
      await page.setViewportSize({ width: breite, height: 900 });
      await page.goto("/");
      await oeffnen(page);
      await feld(page).fill("x".repeat(90));
      await expect(palette(page).getByRole("status")).toContainText("Keine Treffer für");
      expect(await palette(page).evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    });
  }
});

test.describe("Kommandopalette auf dem Handy", { tag: "@phone" }, () => {
  test.skip(({ isMobile }) => !isMobile);
  test.use({ viewport: { width: 375, height: 812 } });

  test("opens from the icon, fills the screen and closes with the button", async ({ page }) => {
    await page.goto("/");
    const kopf = page.locator("header").getByRole("button", { name: "Suchen" });
    await expect(kopf).toBeVisible();
    const box = await kopf.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await expect(page.locator("aside").getByRole("button", { name: "Suchen" })).toBeHidden();
    await kopf.tap();
    await expect(feld(page)).toBeFocused();
    // the screen-filling layout settles after the focus (dvh follows the keyboard): measure until it does
    await expect
      .poll(() =>
        palette(page).evaluate((e) => {
          const r = e.getBoundingClientRect();
          return {
            breite: Math.abs(r.width - innerWidth) <= 1,
            hoehe: Math.abs(r.height - innerHeight) <= 1,
            keinSeitwaerts:
              document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          };
        }),
      )
      .toEqual({ breite: true, hoehe: true, keinSeitwaerts: true });
    expect(await feld(page).evaluate((f) => getComputedStyle(f).fontSize)).toMatch(
      /^(1[6-9]|[2-9]\d)(\.\d+)?px$/,
    );
    await expect(palette(page).getByText("Esc", { exact: false }).last()).toBeHidden();
    const zu = palette(page).getByRole("button", { name: "Schließen" });
    expect((await zu.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await zu.tap();
    await expect(palette(page)).toBeHidden();
    await expect(kopf).toBeFocused();
  });

  test("rows are 44 px tall and meet each other; a tap opens the page", async ({ page }) => {
    await page.goto("/");
    await page.locator("header").getByRole("button", { name: "Suchen" }).tap();
    const rows = zeilen(page);
    await expect(rows).toHaveCount(8);
    // read in one go: the rows are made anew when the lists arrive
    const [a, b] = await rows.evaluateAll((r) =>
      r.slice(0, 2).map((e) => e.getBoundingClientRect().toJSON() as DOMRect),
    );
    expect(a?.height).toBeGreaterThanOrEqual(44);
    expect(Math.abs((b?.y ?? 0) - ((a?.y ?? 0) + (a?.height ?? 0)))).toBeLessThanOrEqual(1);
    await rows
      .filter({ hasText: /^Server/ })
      .first()
      .tap();
    await expect(page).toHaveURL(/\/server$/);
    await expect(palette(page)).toBeHidden();
    await expect(page.locator("#inhalt")).toBeFocused();
  });

  test("shows a long name without scrolling sideways", async ({ page }) => {
    const kunde = await kundeAnlegen(page.request, "A".repeat(150));
    await page.goto("/");
    await page.locator("header").getByRole("button", { name: "Suchen" }).tap();
    await feld(page).fill(eindeutig(kunde.name));
    await expect(zeilen(page)).toHaveCount(1);
    // the page behind may scroll for its own reasons (a long name in its lists): only the palette is judged
    expect(
      await page.evaluate(() => {
        const d = document.querySelector("dialog[open]") as HTMLElement;
        return d.scrollWidth <= d.clientWidth;
      }),
    ).toBe(true);
  });

  test("a tap on an action opens the dialog as before, with no request", async ({ page }) => {
    const i = await installationAnlegen(page.request, neuerHost("laeuft"));
    try {
      await laeuft(page.request, i.installationId);
      await page.goto("/");
      const schreibend = schreibende(page);
      await page.locator("header").getByRole("button", { name: "Suchen" }).tap();
      await feld(page).fill(`neustart ${eindeutig(i.kunde.name)}`);
      await zeilen(page).filter({ hasText: "Neustart" }).tap();
      await expect(page.getByRole("dialog", { name: "Neustart" })).toBeVisible();
      expect(schreibend).toEqual([]);
    } finally {
      i.agent.trennen();
    }
  });

  for (const breite of [375, 412]) {
    for (const schema of ["light", "dark"] as const) {
      test(`axe finds nothing at ${breite} px in ${schema}`, async ({ page }) => {
        await page.setViewportSize({ width: breite, height: 812 });
        await page.emulateMedia({ colorScheme: schema });
        await page.goto("/");
        await page.locator("header").getByRole("button", { name: "Suchen" }).tap();
        await expect(zeilen(page)).toHaveCount(8);
        await ohneBefund(page);
        await feld(page).fill(`zzz${randomUUID().slice(0, 4)}`);
        await expect(palette(page).getByRole("status")).toContainText("Keine Treffer");
        await ohneBefund(page);
      });
    }
  }

  test("the drawer is modal: the palette waits until it is closed", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Navigation", exact: true }).tap();
    await expect(page.getByRole("dialog", { name: "Navigation" })).toBeVisible();
    await kuerzel(page);
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await page.getByRole("button", { name: "Navigation schließen" }).tap();
    await expect(page.getByRole("dialog", { name: "Navigation" })).toBeHidden();
    await kuerzel(page);
    await expect(feld(page)).toBeFocused();
  });
});
