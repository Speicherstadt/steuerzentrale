import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Fehlschlag } from "../anmeldung/api.ts";
import {
  type BetreiberEinstellungen,
  einstellungenQuelleEinsetzen,
} from "../daten/einstellungen.ts";
import { demoEinstellungenQuelle } from "../demo/einstellungen.ts";
import { demo } from "../demo/index.ts";
import {
  absenden,
  GESPEICHERT,
  karte,
  quellenEinsetzen,
  status,
  UNGESPEICHERT,
} from "./speicherstand-hilfen.tsx";
import { aufraeumen, dialog, eintragen, feld, knopf, oeffne, warten } from "./test-dom.tsx";

// Issue #96: the save state of the form "Werte für Apps", whose tabs share one save state
beforeEach(quellenEinsetzen);
afterEach(aufraeumen);

const SCHLUESSEL = "Schlüssel für die KI-Auslesung";
const ELSTER = "Hersteller-ID für ELSTER";
const apps = async (aendern?: () => Promise<Fehlschlag>) => {
  // the demo has one app with values of the operator; a second one gives the tab to change to
  const quelle = demoEinstellungenQuelle(demo);
  einstellungenQuelleEinsetzen({
    ...quelle,
    ...(aendern ? { aendern } : {}),
    apps: async () => {
      const a = await quelle.apps();
      return a.ok
        ? {
            ...a,
            daten: [...a.daten, { ...(a.daten[0] as BetreiberEinstellungen), app: "zweite" }],
          }
        : a;
    },
  });
  const { root } = await oeffne("/einstellungen");
  const k = karte(root, "Werte für Apps");
  const reiter = [...k.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  return { root, k, reiter };
};

describe("Werte für Apps", () => {
  it("asks before another tab, and keeps the tab and the input on 'Weiter bearbeiten'", async () => {
    const { k, reiter } = await apps();
    eintragen(ELSTER, "11111", k);
    flush();
    reiter[1]?.click();
    await warten();
    expect(dialog().textContent).toContain("„Werte für Apps“");
    knopf(dialog(), "Weiter bearbeiten")?.click();
    await warten();
    expect(reiter[0]?.getAttribute("aria-selected")).toBe("true");
    expect(feld<HTMLInputElement>(ELSTER, k).value).toBe("11111");
  });

  it("shows the other tab with its saved state after 'Verwerfen'", async () => {
    const { k, reiter } = await apps();
    eintragen(ELSTER, "11111", k);
    flush();
    reiter[1]?.click();
    await warten();
    knopf(dialog(), "Verwerfen")?.click();
    await warten();
    expect(reiter[1]?.getAttribute("aria-selected")).toBe("true");
    expect(status(k)?.textContent).toContain(GESPEICHERT);
  });

  it("holds a tab change while it saves, without a question", async () => {
    let fertig: () => void = () => {};
    const quelle = demoEinstellungenQuelle(demo);
    einstellungenQuelleEinsetzen({
      ...quelle,
      apps: async () => {
        const a = await quelle.apps();
        return a.ok
          ? {
              ...a,
              daten: [...a.daten, { ...(a.daten[0] as BetreiberEinstellungen), app: "zweite" }],
            }
          : a;
      },
      aendern: (app, neu) =>
        new Promise((f) => {
          fertig = () => f(quelle.aendern(app, neu));
        }),
    });
    const { root } = await oeffne("/einstellungen");
    const k = karte(root, "Werte für Apps");
    const reiter = [...k.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    eintragen(ELSTER, "11111", k);
    k.querySelector("form")?.requestSubmit();
    flush();
    reiter[1]?.click();
    await warten();
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(reiter[0]?.getAttribute("aria-selected")).toBe("true");
    fertig();
    await warten();
  });
});

describe("Werte für Apps, clean and secrets", () => {
  it("shows the other tab without the error of the one left with 'Verwerfen'", async () => {
    const { k, reiter } = await apps(async () => ({ ok: false, status: 0, fehler: "netz" }));
    eintragen(ELSTER, "11111", k);
    await absenden(k);
    expect(k.querySelector('[role="alert"]:not(.hidden)')).not.toBeNull();
    reiter[1]?.click();
    await warten();
    knopf(dialog(), "Verwerfen")?.click();
    await warten();
    expect(status(k)?.textContent).toContain(GESPEICHERT);
    expect(k.querySelector('form [role="alert"]:not(.hidden)')).toBeNull();
  });

  it("asks nothing when clean, and keeps its status region through a save", async () => {
    const { k, reiter } = await apps();
    const region = status(k);
    eintragen(ELSTER, "54321", k);
    await absenden(k);
    expect(status(k)).toBe(region);
    expect(region?.textContent).toContain(GESPEICHERT);
    reiter[1]?.click();
    await warten();
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(reiter[1]?.getAttribute("aria-selected")).toBe("true");
  });

  it("counts a secret only once something is typed, and Verwerfen empties it", async () => {
    const { k } = await apps();
    knopf(k, "Ändern")?.click();
    await warten();
    expect(status(k)?.textContent).toContain(GESPEICHERT);
    eintragen(SCHLUESSEL, "geheim-4711", k);
    flush();
    expect(status(k)?.textContent).toContain(UNGESPEICHERT);
    knopf(k, "Verwerfen")?.click();
    flush();
    expect(feld<HTMLInputElement>(SCHLUESSEL, k).value).toBe("");
    expect(status(k)?.textContent).toContain(GESPEICHERT);
  });

  it("empties a typed secret after saving, and it shows nowhere", async () => {
    const { root, k } = await apps();
    knopf(k, "Ändern")?.click();
    await warten();
    eintragen(SCHLUESSEL, "geheim-4711", k);
    await absenden(k);
    expect(root.innerHTML).not.toContain("geheim-4711");
    expect(root.textContent).not.toContain("geheim-4711");
  });
});
