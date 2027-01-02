import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";

// The pictures of README.md and docs/ from the demo (playwright.screenshots.config.ts). Each page in
// light and dark; the phone only for the overview. SCREENSHOT_DIR collects them (the workflow turns
// them into WebP under docs/assets/screenshots/); without it they land in test-results/.
const ziel =
  process.env.SCREENSHOT_DIR ?? join(import.meta.dirname, "../../test-results/screenshots");
mkdirSync(ziel, { recursive: true });

const THEMEN = [
  { name: "hell", colorScheme: "light" },
  { name: "dunkel", colorScheme: "dark" },
] as const;

/** A page of the demo by its hash route, ready once its heading stands */
const oeffnen = async (page: Page, route: string): Promise<void> => {
  await page.goto(`#${route}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
};

const SEITEN = [
  { name: "uebersicht", route: "/" },
  { name: "dienst", route: "/dienste/atelier-nord" },
  { name: "protokoll", route: "/protokoll" },
];

for (const thema of THEMEN) {
  test.describe(thema.name, () => {
    test.use({ colorScheme: thema.colorScheme });

    for (const seite of SEITEN) {
      test(seite.name, async ({ page }, info) => {
        test.skip(info.project.name !== "desktop", "the phone takes the overview only");
        await oeffnen(page, seite.route);
        await page.screenshot({ path: join(ziel, `${seite.name}-${thema.name}.png`) });
      });
    }

    test("uebersicht auf dem Handy", async ({ page }, info) => {
      test.skip(info.project.name !== "phone", "phone only");
      await oeffnen(page, "/");
      await page.screenshot({ path: join(ziel, `handy-uebersicht-${thema.name}.png`) });
    });
  });
}
