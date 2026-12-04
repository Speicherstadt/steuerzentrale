import { describe, expect, it, vi } from "vitest";
import { kundenQuelle, kundenQuelleEinsetzen } from "../daten/kunden.ts";
import { oeffne, warten } from "../seiten/test-dom.tsx";
import {
  einrichten,
  feld,
  kuerzel,
  namen,
  offen,
  optionen,
  schlaf,
  stand,
  status,
  suche,
  taste,
  tippe,
} from "./palette-test-hilfen.ts";

// The palette in the shell: where a hit leads, and what it reads and says while it does.
einrichten();

describe("choosing a hit", () => {
  it("opens the first hit with Enter, closes first, and navigates once", async () => {
    const { router } = await oeffne("/");
    const nav = vi.spyOn(router, "navigate");
    kuerzel();
    await tippe("kunden");
    const f = feld() as HTMLElement;
    taste(f, "Enter");
    taste(f, "Enter");
    await warten();
    expect(nav).toHaveBeenCalledTimes(1);
    expect(router.state.location.pathname).toBe("/kunden");
    expect(offen()).toBeNull();
    expect(document.activeElement?.id).toBe("inhalt");
  });

  it("puts the focus on the page in the same event as the choice, never back on the trigger", async () => {
    await oeffne("/");
    const ausloeser = document.querySelector<HTMLElement>("[data-palette-ausloeser]");
    ausloeser?.focus();
    kuerzel();
    await tippe("kunden");
    taste(feld() as HTMLElement, "Enter");
    // before the navigation settles: a held Enter would click the trigger the focus returned to
    expect(document.activeElement).not.toBe(ausloeser);
    expect(document.activeElement?.id).toBe("inhalt");
    await warten();
  });

  it("does nothing on Enter while nothing is chosen", async () => {
    const { router } = await oeffne("/server");
    kuerzel();
    taste(feld() as HTMLElement, "Enter");
    await warten();
    expect(router.state.location.pathname).toBe("/server");
    expect(offen()).not.toBeNull();
  });

  it("says 'Keine Treffer' as a status outside the listbox, and shows no listbox", async () => {
    await oeffne("/");
    kuerzel();
    await suche("zzzqq");
    expect(status()).toContain("Keine Treffer für „zzzqq“. Versuche einen kürzeren Namen.");
    expect(document.querySelector('dialog[open] [role="listbox"]')).toBeNull();
    expect(feld()?.getAttribute("aria-expanded")).toBe("false");
  });

  it("keeps the status and the footer out of the listbox, the footer hidden", async () => {
    await oeffne("/");
    kuerzel();
    await suche("a");
    const liste = document.querySelector('dialog[open] [role="listbox"]') as HTMLElement;
    expect(liste.querySelector('[role="status"]')).toBeNull();
    const fuss = [...document.querySelectorAll('dialog[open] [aria-hidden="true"]')].find((e) =>
      e.textContent?.includes("Esc"),
    );
    expect(fuss).toBeDefined();
  });

  it("answers a pointer over a row and not a touch, and keeps the focus in the field on mousedown", async () => {
    await oeffne("/");
    kuerzel();
    await warten();
    optionen()[2]?.dispatchEvent(
      new PointerEvent("pointermove", { pointerType: "touch", bubbles: true }),
    );
    await warten();
    expect(optionen()[2]?.getAttribute("aria-selected")).toBe("false");
    optionen()[2]?.dispatchEvent(
      new PointerEvent("pointermove", { pointerType: "mouse", bubbles: true }),
    );
    await warten();
    expect(optionen()[2]?.getAttribute("aria-selected")).toBe("true");
    const e = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    optionen()[2]?.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(feld());
  });

  it("carries no animation", async () => {
    await oeffne("/");
    kuerzel();
    const klassen = [offen(), ...optionen()].map((e) => e?.getAttribute("class") ?? "").join(" ");
    expect(klassen).not.toMatch(/transition|animate|duration/);
  });
});

describe("what it reads", () => {
  it("loads again at every opening, empty field each time, and writes nothing to the browser storage", async () => {
    await oeffne("/");
    const speicher = vi.spyOn(Storage.prototype, "setItem");
    kuerzel();
    await suche("zzz");
    kuerzel();
    kuerzel();
    expect(feld()?.value).toBe("");
    expect(speicher).not.toHaveBeenCalled();
  });

  it("names a source that fails, still finds the pages, and reloads on request", async () => {
    kundenQuelleEinsetzen({
      ...stand.kunden,
      liste: async () => ({ ok: false, status: 500, fehler: "boom" }),
    });
    await oeffne("/");
    kuerzel();
    await tippe("server");
    const alarm = () => document.querySelector('dialog[open] [role="alert"]');
    // the list of apps reads the customers for their names, so their failure takes the apps along
    expect(alarm()?.textContent).toContain("Apps, Server und Kunden konnten nicht geladen werden.");
    expect(namen()).toContain("Server");
    expect(namen()).not.toContain("Haben");
    kundenQuelleEinsetzen(stand.kunden);
    const liste = vi.spyOn(kundenQuelle(), "liste");
    const erneut = [...document.querySelectorAll("dialog[open] button")].find(
      (b) => b.textContent === "Erneut laden",
    ) as HTMLElement;
    erneut.click();
    await warten();
    expect(liste).toHaveBeenCalled();
    expect(alarm()).toBeNull();
    expect(document.activeElement).toBe(feld());
    await tippe("haben");
    expect(namen()).toContain("Haben");
  });

  it("shows a wait only after 400 ms and does not say 'Keine Treffer' while it checks", async () => {
    const k = stand.kunden;
    kundenQuelleEinsetzen({
      ...k,
      liste: async () => {
        await schlaf(600);
        return k.liste();
      },
    });
    await oeffne("/");
    kuerzel();
    await tippe("neustart");
    expect(status()).toBe("");
    await schlaf(450);
    await warten();
    expect(status()).toContain("Lädt Apps, Server und Kunden …");
    await schlaf(400);
    await warten();
    expect(status()).not.toContain("Lädt");
    expect(status()).not.toContain("Keine Treffer");
    await schlaf(300);
    await warten();
    expect(optionen().length).toBeGreaterThan(0);
  });

  it("marks the field busy while a source is read, and not afterwards", async () => {
    const k = stand.kunden;
    kundenQuelleEinsetzen({
      ...k,
      liste: async () => {
        await schlaf(300);
        return k.liste();
      },
    });
    await oeffne("/");
    kuerzel();
    await warten();
    expect(feld()?.getAttribute("aria-busy")).toBe("true");
    await schlaf(400);
    await warten();
    expect(feld()?.hasAttribute("aria-busy")).toBe(false);
  });
});
