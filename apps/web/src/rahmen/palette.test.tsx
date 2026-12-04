import { describe, expect, it } from "vitest";
import { oeffne, warten } from "../seiten/test-dom.tsx";
import {
  aktivId,
  einrichten,
  feld,
  gewaehlt,
  kuerzel,
  offen,
  optionen,
  plattform,
  suche,
  taste,
  tippe,
} from "./palette-test-hilfen.ts";

// The palette in the shell against the demo's sources: how it opens and closes, and the list with
// its keys. Layout is for Playwright.
einrichten();

describe("opening and closing", () => {
  it("opens with Ctrl+K into the empty field and closes with it again", async () => {
    await oeffne("/");
    const e = kuerzel();
    expect(e.defaultPrevented).toBe(true);
    expect(feld()).not.toBeNull();
    expect(document.activeElement).toBe(feld());
    expect(feld()?.value).toBe("");
    expect(kuerzel().defaultPrevented).toBe(true);
    expect(offen()).toBeNull();
  });

  it("takes Cmd+K and not Ctrl+K on a Mac", async () => {
    plattform("MacIntel");
    await oeffne("/");
    expect(kuerzel({ ctrlKey: true }).defaultPrevented).toBe(false);
    expect(offen()).toBeNull();
    expect(kuerzel({ metaKey: true }).defaultPrevented).toBe(true);
    expect(feld()).not.toBeNull();
  });

  it("leaves the key to a dialog that is open", async () => {
    await oeffne("/");
    const fremd = document.createElement("dialog");
    fremd.setAttribute("open", "");
    document.body.append(fremd);
    expect(kuerzel().defaultPrevented).toBe(false);
    expect(
      document.querySelector('[role="combobox"][aria-expanded]')?.closest("dialog")?.open,
    ).toBe(false);
    fremd.remove();
  });

  it("gives the focus back to the field it came from on Esc", async () => {
    await oeffne("/");
    const vorher = document.createElement("input");
    document.body.append(vorher);
    vorher.focus();
    kuerzel();
    await tippe("abc");
    taste(feld() as HTMLElement, "Escape");
    expect(offen()).toBeNull();
    expect(document.activeElement).toBe(vorher);
  });

  it("gives the focus to the visible trigger when it came from nowhere, else to the page", async () => {
    await oeffne("/");
    (document.activeElement as HTMLElement | null)?.blur();
    const ausloeser = [...document.querySelectorAll<HTMLElement>("[data-palette-ausloeser]")];
    expect(ausloeser.length).toBeGreaterThan(0);
    const sichtbar = ausloeser[ausloeser.length - 1] as HTMLElement;
    // the layout is no part of this DOM: only the last trigger counts as shown
    for (const e of ausloeser)
      e.getClientRects = () => (e === sichtbar ? [new DOMRect(0, 0, 10, 10)] : []) as never;
    kuerzel();
    taste(feld() as HTMLElement, "Escape");
    expect(document.activeElement).toBe(sichtbar);
    for (const e of ausloeser) e.getClientRects = () => [] as never;
    (document.activeElement as HTMLElement | null)?.blur();
    kuerzel();
    taste(feld() as HTMLElement, "Escape");
    expect(document.activeElement).toBe(document.getElementById("inhalt"));
  });

  it("gives the focus back to the visible trigger when the element it came from is hidden", async () => {
    await oeffne("/");
    const vorher = document.createElement("input");
    document.body.append(vorher);
    vorher.focus();
    const ausloeser = [...document.querySelectorAll<HTMLElement>("[data-palette-ausloeser]")];
    const sichtbar = ausloeser[ausloeser.length - 1] as HTMLElement;
    for (const e of ausloeser)
      e.getClientRects = () => (e === sichtbar ? [new DOMRect(0, 0, 10, 10)] : []) as never;
    kuerzel();
    // hidden meanwhile: it has no box
    vorher.getClientRects = () => [] as never;
    taste(feld() as HTMLElement, "Escape");
    expect(document.activeElement).toBe(sichtbar);
    vorher.remove();
  });

  it("names the field for what it finds, and the placeholder is part of that name", async () => {
    await oeffne("/");
    kuerzel();
    const name = feld()?.getAttribute("aria-label") ?? "";
    expect(name).toBe("Seite, App, Server, Kunde oder Aktion suchen");
    expect(name.toLowerCase()).toContain(
      (feld()?.placeholder ?? "").replace(" …", "").toLowerCase(),
    );
  });

  it("is not in the pages outside the shell", async () => {
    await oeffne("/anmelden");
    expect(kuerzel().defaultPrevented).toBe(false);
    expect(document.querySelector('[role="combobox"]')).toBeNull();
  });
});

describe("the list", () => {
  it("is a combobox over a listbox with named groups, and nothing chosen while the field is empty", async () => {
    await oeffne("/");
    kuerzel();
    const f = feld() as HTMLInputElement;
    expect(f.getAttribute("aria-autocomplete")).toBe("list");
    expect(f.getAttribute("aria-controls")).toBeTruthy();
    expect(f.getAttribute("aria-activedescendant")).toBeNull();
    expect(optionen()).toHaveLength(8);
    await suche("a");
    const liste = document.querySelector('dialog[open] [role="listbox"]') as HTMLElement;
    expect(f.getAttribute("aria-controls")).toBe(liste.id);
    expect(f.getAttribute("aria-expanded")).toBe("true");
    for (const g of liste.querySelectorAll('[role="group"]')) {
      const kopf = document.getElementById(g.getAttribute("aria-labelledby") ?? "");
      expect(kopf?.textContent).toBeTruthy();
    }
    const alle = optionen();
    expect(alle.length).toBeGreaterThan(1);
    expect(
      alle.every((o) => ["true", "false"].includes(o.getAttribute("aria-selected") ?? "")),
    ).toBe(true);
    expect(f.getAttribute("aria-activedescendant")).toBe(alle[0]?.id);
  });

  it("chooses with the arrows around the list, with Page keys to the ends, and leaves Home and End to the text", async () => {
    await oeffne("/");
    kuerzel();
    await tippe("a");
    const n = optionen().length;
    const f = feld() as HTMLElement;
    const wo = () => optionen().findIndex((o) => o.id === aktivId());
    expect(wo()).toBe(0);
    taste(f, "ArrowDown");
    await warten();
    expect(wo()).toBe(1);
    expect(gewaehlt()).toHaveLength(1);
    taste(f, "ArrowUp");
    await warten();
    taste(f, "ArrowUp");
    await warten();
    expect(wo()).toBe(n - 1);
    taste(f, "ArrowDown");
    await warten();
    expect(wo()).toBe(0);
    taste(f, "PageDown");
    await warten();
    expect(wo()).toBe(n - 1);
    taste(f, "PageUp");
    await warten();
    expect(wo()).toBe(0);
    taste(f, "ArrowDown");
    await warten();
    expect(taste(f, "End").defaultPrevented).toBe(false);
    expect(taste(f, "Home").defaultPrevented).toBe(false);
    await warten();
    expect(wo()).toBe(1);
  });

  it("starts at the last row on ArrowUp when the field is empty", async () => {
    await oeffne("/");
    kuerzel();
    taste(feld() as HTMLElement, "ArrowUp");
    await warten();
    expect(optionen().findIndex((o) => o.id === aktivId())).toBe(7);
  });
});
