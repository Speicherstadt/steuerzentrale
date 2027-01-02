import type { AussenZustand, InstanzMeldung } from "@steuerzentrale/planung";
import { describe, expect, it } from "vitest";
import { befundeGeordnet, prozentVon, stufe } from "./dienste.ts";
import { abfrage, type Dienst, type OffenerBefund, type Quelle } from "./zentrale.ts";

const monat = { jahr: 2026, monat: 11, minuten: 100, gemessen: 100, rot: 0, anteil: 1 };
const q = (still = false): Quelle => ({
  id: "s1",
  name: "S",
  angelegtAm: 0,
  gemeldetAm: 0,
  still,
  pruefungen: [],
});
const d = (aussen: AussenZustand | null, meldung?: Partial<InstanzMeldung>): Dienst => ({
  id: "d",
  name: "D",
  adresse: "https://d.example.org",
  pfad: "/",
  angelegtAm: 0,
  quelleId: meldung ? "s1" : null,
  aussen: aussen && {
    zustand: aussen,
    grund: { code: "erreichbar", werte: {} },
    seit: 0,
    geprueftAm: 0,
  },
  zertifikatBis: null,
  meldung: meldung
    ? {
        zustand: "laeuft",
        version: null,
        sicherungAm: null,
        speicherBytes: null,
        gesperrt: false,
        ...meldung,
      }
    : null,
  verfuegbarkeit: monat,
});

describe("stufe", () => {
  it("takes the worse of outside and the server's report; an old report does not count", () => {
    expect(stufe(d("gruen"), undefined)).toBe("gut");
    expect(stufe(d("rot"), undefined)).toBe("gestoert");
    expect(stufe(d(null), undefined)).toBe("unbekannt");
    expect(stufe(d("gruen", { zustand: "neustart" }), q())).toBe("gestoert");
    expect(stufe(d("gruen", { zustand: "neustart" }), q(true))).toBe("gut");
    expect(stufe(d("rot", { zustand: "gestoppt", gesperrt: true }), q())).toBe("gesperrt");
  });
});

it("never rounds an availability up to 100 percent", () => {
  expect(prozentVon({ ...monat, anteil: 0.999999 })).toBe(99.99);
  expect(prozentVon(monat)).toBe(100);
  expect(prozentVon({ ...monat, anteil: null })).toBeUndefined();
});

it("orders findings by severity, then by how long they are open", () => {
  const b = (schwere: OffenerBefund["schwere"], seit: number) =>
    ({ schwere, seit }) as OffenerBefund;
  const alle = [b("warn", 1), b("fehler", 9), b("fehler", 3)];
  expect(befundeGeordnet(alle).map((x) => x.seit)).toEqual([3, 9, 1]);
});

it("writes a list's query with repeated values and the cursor", () => {
  expect(abfrage({})).toBe("");
  expect(abfrage({ schwere: ["warn", "info"], ziel: undefined }, "a b")).toBe(
    "?schwere=warn&schwere=info&weiter=a+b",
  );
});
