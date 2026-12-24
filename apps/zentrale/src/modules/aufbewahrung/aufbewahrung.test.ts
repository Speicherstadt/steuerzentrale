import { describe, expect, it } from "vitest";
import { auditLog, dienstVerfuegbarkeit, ereignisse, zustellungen } from "../../db/schema.ts";
import { testDatenbank } from "../../db/test-db.ts";
import { schreiben } from "../audit/index.ts";
import {
  aufbewahren,
  aufbewahrungsGrenzen,
  aufbewahrungsSchleife,
  monateZurueck,
} from "./index.ts";

const TAG = 24 * 60 * 60 * 1000;
const JETZT = Date.UTC(2026, 10, 20, 12, 0, 0);

describe("monateZurueck", () => {
  it("goes back whole calendar months", () => {
    expect(monateZurueck(JETZT, 13)).toBe(Date.UTC(2025, 9, 20, 12, 0, 0));
  });

  it("takes the last day of a shorter month", () => {
    expect(monateZurueck(Date.UTC(2026, 2, 31), 1)).toBe(Date.UTC(2026, 1, 28));
    expect(monateZurueck(Date.UTC(2025, 2, 31), 13)).toBe(Date.UTC(2024, 1, 29));
  });
});

describe("aufbewahrungsGrenzen", () => {
  it("keeps deliveries 30 days, events and the hourly checks from outside 13 months", () => {
    expect(aufbewahrungsGrenzen(JETZT)).toEqual({
      zustellungen: JETZT - 30 * TAG,
      ereignisse: Date.UTC(2025, 9, 20, 12, 0, 0),
      dienstVerfuegbarkeit: Date.UTC(2025, 9, 20, 12, 0, 0),
    });
  });
});

const befuellt = () => {
  const offen = testDatenbank();
  for (const betreiberId of ["b1", "b2"]) {
    const kontext = { betreiberId, akteur: "konto", jetzt: JETZT - 400 * TAG, grund: "Test" };
    schreiben(offen.schreibDb, kontext, "anlegen", (s) => {
      s.einfuegen("betreiber", { betreiberId, name: betreiberId, angelegtAm: kontext.jetzt });
      for (const [id, alter] of [
        ["alt", 31],
        ["jung", 29],
      ] as const) {
        s.einfuegen("zustellungen", {
          betreiberId,
          zustellungId: `e.${id}`,
          ereignisId: "e",
          empfaengerId: id,
          schwere: "fehler",
          zustand: "zugestellt",
          versuche: 1,
          faelligAm: JETZT - alter * TAG,
          angelegtAm: JETZT - alter * TAG,
        });
      }
      for (const [id, zeitpunkt] of [
        ["alt", monateZurueck(JETZT, 13) - 1],
        ["jung", monateZurueck(JETZT, 13) + 1],
      ] as const) {
        s.einfuegen("ereignisse", {
          betreiberId,
          ereignisId: id,
          zeitpunkt,
          art: "a",
          schwere: "hinweis",
          ziel: "z",
          text: "t",
        });
      }
    });
    // the hourly counts of the checks from outside, a measurement; the service does not matter here
    offen.sqlite.run("PRAGMA foreign_keys = OFF");
    for (const stunde of [monateZurueck(JETZT, 13) - 3_600_000, monateZurueck(JETZT, 13)])
      offen.sqlite.run("INSERT INTO dienst_verfuegbarkeit VALUES (?, 'd1', ?, 60, 0)", [
        betreiberId,
        stunde,
      ]);
    offen.sqlite.run("PRAGMA foreign_keys = ON");
  }
  return offen;
};

describe("aufbewahren", () => {
  it("deletes old deliveries, events and counts of every operator and keeps the young", () => {
    const { db, schreibDb } = befuellt();
    expect(aufbewahren(db, schreibDb, JETZT)).toEqual({
      zustellungen: 2,
      ereignisse: 2,
      dienstVerfuegbarkeit: 2,
    });
    expect(
      db
        .select()
        .from(dienstVerfuegbarkeit)
        .all()
        .map((z) => z.stunde),
    ).toEqual([monateZurueck(JETZT, 13), monateZurueck(JETZT, 13)]);
    expect(
      db
        .select()
        .from(zustellungen)
        .all()
        .map((z) => z.empfaengerId),
    ).toEqual(["jung", "jung"]);
    expect(
      db
        .select()
        .from(ereignisse)
        .all()
        .map((z) => z.ereignisId),
    ).toEqual(["jung", "jung"]);
  });

  it("leaves the audit log whole, however old, and records the run in it", () => {
    const { db, schreibDb } = befuellt();
    const vorher = db.select().from(auditLog).all();
    expect(vorher.every((e) => e.zeitpunkt === JETZT - 400 * TAG)).toBe(true);
    aufbewahren(db, schreibDb, JETZT);
    const nachher = db.select().from(auditLog).all();
    expect(nachher.slice(0, vorher.length)).toEqual(vorher);
    expect(nachher.slice(vorher.length).map((e) => [e.betreiberId, e.aktion, e.akteur])).toEqual(
      expect.arrayContaining([
        ["b1", "aufbewahrung", "system"],
        ["b2", "aufbewahrung", "system"],
      ]),
    );
  });
});

describe("aufbewahrungsSchleife", () => {
  it("runs at once and then once a day", () => {
    const { db, schreibDb } = befuellt();
    const geplant: number[] = [];
    const zeilen: string[] = [];
    aufbewahrungsSchleife(
      db,
      schreibDb,
      () => JETZT,
      (_lauf, ms) => geplant.push(ms),
      (z) => zeilen.push(z),
    );
    expect(geplant).toEqual([TAG]);
    expect(JSON.parse(zeilen[0] ?? "")).toMatchObject({ msg: "retention" });
    expect(db.select().from(zustellungen).all()).toHaveLength(2);
  });
});
