import { describe, expect, it } from "vitest";
import type { AussenStand } from "./aussen.ts";
import {
  type DienstLage,
  dienstUrteil,
  istStill,
  quellenUrteil,
  SICHERUNG_FRIST_MS,
  STILL_NACH_MS,
} from "./befunde.ts";
import type { InstanzMeldung } from "./meldung.ts";

const T = Date.UTC(2026, 10, 23, 12);
const TAG = 86_400_000;
const gruen: AussenStand = {
  zustand: "gruen",
  grund: { code: "erreichbar", werte: { status: "200", ms: "40" } },
  seit: T - TAG,
  geprueftAm: T,
};
const rot: AussenStand = {
  ...gruen,
  zustand: "rot",
  grund: { code: "health", werte: { status: "502" } },
};
const meldung: InstanzMeldung = {
  zustand: "laeuft",
  version: "1.0.0",
  sicherungAm: T - 3_600_000,
  speicherBytes: 1,
  gesperrt: false,
};
const lage = (teil: Partial<DienstLage> = {}): DienstLage => ({
  name: "Muster",
  angelegtAm: T - 10 * TAG,
  aussen: gruen,
  zertifikatBis: T + 60 * TAG,
  meldung,
  still: false,
  ...teil,
});
const arten = (d: DienstLage) => dienstUrteil(d, T).befunde.map((b) => b.art);

describe("dienstUrteil", () => {
  it("finds nothing about a healthy service", () => {
    expect(dienstUrteil(lage(), T)).toEqual({ befunde: [], offen: [] });
  });

  it("makes one fault of what is wrong inside and outside", () => {
    const d = lage({ aussen: rot, meldung: { ...meldung, zustand: "neustart" } });
    expect(dienstUrteil(d, T).befunde).toEqual([
      {
        art: "stoerung",
        merkmal: "",
        schwere: "fehler",
        text: "Muster: App startet ständig neu, von außen nicht erreichbar (Antwort HTTP 502)",
      },
    ]);
  });

  it("finds no fault about an instance closed on purpose, but still wants its backup", () => {
    const gesperrt = { ...meldung, gesperrt: true, zustand: "gestoppt" as const };
    expect(arten(lage({ aussen: rot, meldung: gesperrt }))).toEqual([]);
    const alt = { ...gesperrt, sicherungAm: T - 3 * TAG };
    expect(arten(lage({ aussen: rot, meldung: alt }))).toEqual(["sicherung"]);
  });

  it("leaves a fault as it is while nothing can be judged", () => {
    expect(dienstUrteil(lage({ aussen: null }), T).offen).toEqual(["stoerung"]);
    const altePruefung = { ...gruen, geprueftAm: T - 10 * 60_000 };
    expect(dienstUrteil(lage({ aussen: altePruefung }), T).offen).toEqual(["stoerung"]);
  });

  it("does not trust the old report of a silent server", () => {
    const d = lage({ still: true, meldung: { ...meldung, zustand: "fehler", sicherungAm: 0 } });
    expect(dienstUrteil(d, T)).toEqual({ befunde: [], offen: ["sicherung"] });
  });

  it("warns of an old or missing backup only after the grace", () => {
    const am = (sicherungAm: number | null) => lage({ meldung: { ...meldung, sicherungAm } });
    expect(arten(am(T - SICHERUNG_FRIST_MS))).toEqual([]);
    expect(arten(am(T - SICHERUNG_FRIST_MS - 1))).toEqual(["sicherung"]);
    expect(arten(am(null))).toEqual(["sicherung"]);
    expect(arten({ ...am(null), angelegtAm: T - TAG })).toEqual([]);
    const steht = lage({ meldung: { ...meldung, zustand: "fehler", sicherungAm: null } });
    expect(dienstUrteil(steht, T).offen).toEqual(["sicherung"]);
  });

  it("warns two weeks before a certificate ends, and keeps that while no check sees one", () => {
    expect(arten(lage({ zertifikatBis: T + 14 * TAG }))).toEqual([]);
    expect(dienstUrteil(lage({ zertifikatBis: T + 14 * TAG - 1 }), T).befunde).toMatchObject([
      { art: "zertifikat", text: "Muster: Zertifikat läuft in 13 Tagen ab" },
    ]);
    expect(dienstUrteil(lage({ zertifikatBis: null }), T).offen).toEqual(["zertifikat"]);
  });

  it("asks a service entered by hand for no backup", () => {
    expect(dienstUrteil(lage({ meldung: null }), T)).toEqual({ befunde: [], offen: [] });
  });
});

describe("quellenUrteil", () => {
  const q = { name: "Server 1", gemeldetAm: T, still: false, pruefungen: [] };

  it("names each check that failed", () => {
    const pruefungen = [
      { name: "RAM", ok: false, text: "95 % belegt" },
      { name: "Platte", ok: true, text: "40 % belegt" },
    ];
    expect(quellenUrteil({ ...q, pruefungen }).befunde).toEqual([
      { art: "pruefung", merkmal: "RAM", schwere: "warn", text: "Server 1: RAM: 95 % belegt" },
    ]);
  });

  it("reports silence as a fault and keeps the checks as they were", () => {
    const u = quellenUrteil({ ...q, still: true });
    expect(u.befunde.map((b) => b.art)).toEqual(["still"]);
    expect(u.offen).toEqual(["pruefung"]);
  });

  it("finds nothing before the first report", () => {
    expect(quellenUrteil({ ...q, gemeldetAm: null })).toEqual({ befunde: [], offen: [] });
  });
});

describe("istStill", () => {
  it("counts from the last report, but not the time the Zentrale itself was away", () => {
    expect(istStill(T, 0, T + STILL_NACH_MS - 1)).toBe(false);
    expect(istStill(T, 0, T + STILL_NACH_MS)).toBe(true);
    const neustart = T + TAG;
    expect(istStill(T, neustart, neustart + STILL_NACH_MS - 1)).toBe(false);
    expect(istStill(T, neustart, neustart + STILL_NACH_MS)).toBe(true);
    expect(istStill(null, 0, T)).toBe(false);
  });
});
