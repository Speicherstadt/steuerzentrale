import { setLocale } from "@steuerzentrale/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type Dienst,
  type Uebersicht,
  type Zentrale,
  zentraleEinsetzen,
} from "../daten/zentrale.ts";
import { demoZentrale } from "../demo/zentrale.ts";
import { aufraeumen, demoEinsetzen, oeffne, warten } from "./test-dom.tsx";

beforeEach(() => {
  setLocale("de", { reload: false });
  demoEinsetzen();
});
afterEach(() => {
  aufraeumen();
  vi.unstubAllGlobals();
});

const demoDaten = async (): Promise<Uebersicht> => {
  const a = await demoZentrale().uebersicht();
  if (!a.ok) throw new Error("the demo answers");
  return a.daten;
};

const eingesetzt = (teil: Partial<Zentrale>) => zentraleEinsetzen({ ...demoZentrale(), ...teil });

/** The overview's own clock: what it runs every minute, called by hand */
const taktVonHand = () => {
  const takte: (() => void)[] = [];
  vi.stubGlobal("setInterval", (fn: () => void, ms: number) => {
    if (ms === 60_000) takte.push(fn);
    return 0;
  });
  return async () => {
    for (const t of takte) t();
    await warten();
  };
};

describe("the verdict without a finding", () => {
  const mit = async (aendern: (d: Dienst) => Dienst) => {
    const u = await demoDaten();
    const buchladen = u.dienste.filter((d) => d.id === "buchladen").map(aendern);
    zentraleEinsetzen(demoZentrale({ ...u, befunde: [], dienste: buchladen }));
    return (await oeffne("/")).root.querySelector("main h2")?.textContent;
  };

  it("is good only when every service was checked and runs", async () => {
    expect(await mit((d) => d)).toBe("Alles läuft");
  });

  it("names a fault that is too young for a finding", async () => {
    const text = await mit((d) => ({ ...d, aussen: d.aussen && { ...d.aussen, zustand: "rot" } }));
    expect(text).toBe("1 Dienst ist gerade gestört");
  });

  it("names a service that was not checked", async () => {
    expect(await mit((d) => ({ ...d, aussen: null }))).toBe("1 Dienst ist nicht geprüft");
  });
});

describe("reading itself anew", () => {
  it("moves the time it states", async () => {
    const naechster = taktVonHand();
    const demo = demoZentrale();
    const uhr = vi.fn(() => demo.jetzt());
    eingesetzt({ jetzt: uhr });
    const { root } = await oeffne("/");
    const stand = () => root.querySelector("main h2 + p")?.textContent;
    const vorher = stand();
    uhr.mockImplementation(() => demo.jetzt() + 5 * 60_000);
    await naechster();
    expect(stand()).not.toBe(vorher);
  });

  it("keeps the focus on a service's link", async () => {
    const naechster = taktVonHand();
    const u = await demoDaten();
    // each answer of the API is parsed anew: equal values, other objects
    eingesetzt({
      uebersicht: async () => ({ ok: true, status: 200, daten: structuredClone(u) }),
    });
    const { root } = await oeffne("/");
    const link = root.querySelector<HTMLAnchorElement>('tbody a[href="/dienste/buchladen"]');
    link?.focus();
    await naechster();
    expect(document.activeElement?.getAttribute("href")).toBe("/dienste/buchladen");
  });
});

it("a finding of a server leads to its checks on the overview", async () => {
  const { root } = await oeffne("/");
  expect(root.querySelector('main a[href="/#server"]')?.textContent).toContain("Platte");
  expect(root.querySelector("#server")?.textContent).toContain("86 % belegt");
});

it("an event says that a fault is over", async () => {
  const { root } = await oeffne("/protokoll");
  const li = [...root.querySelectorAll("main li")].find((x) =>
    x.textContent?.includes("Buchladen"),
  );
  expect(li?.textContent).toContain("Behoben: Buchladen am Markt: von außen nicht erreichbar");
  expect(li?.querySelector("svg")?.getAttribute("aria-label")).toBe("Behoben");
});

describe("a failed read is no empty list", () => {
  const kaputt = async () => ({ ok: false as const, status: 500, fehler: "intern" });
  it.each([
    ["/einstellungen?tab=konten", "Keine Konten.", { mitglieder: kaputt }],
    ["/einstellungen?tab=server", "Noch kein Server.", { uebersicht: kaputt }],
    ["/dienste/buchladen", "Noch nicht geprüft", { verfuegbarkeit: kaputt }],
    ["/protokoll", "Keine Ereignisse.", { ereignisse: kaputt }],
  ])("%s", async (pfad, leer, teil) => {
    eingesetzt(teil);
    const { root } = await oeffne(pfad);
    const fehler = [...root.querySelectorAll("main [role=alert]")].map((p) => p.textContent);
    expect(fehler).toContain("Das hat nicht geklappt.");
    expect(root.querySelector("main")?.textContent).not.toContain(leer);
  });
});
