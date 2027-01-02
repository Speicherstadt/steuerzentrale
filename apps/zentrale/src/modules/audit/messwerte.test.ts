import { describe, expect, it } from "vitest";
import {
  auditLog,
  befunde,
  dienstPruefungen,
  dienstVerfuegbarkeit,
  quellen,
} from "../../db/schema.ts";
import { dienstEinfuegen, quelleEinfuegen, zweiBetreiber } from "../../testhilfen/betrieb.ts";
import {
  type BefundZeile,
  befundLoeschen,
  befundSetzen,
  meldungSetzen,
  pruefungSetzen,
} from "./messwerte.ts";

describe("measurements", () => {
  it("keep a server's newest report at its own row only, without an audit entry", () => {
    const { db, schreibDb } = zweiBetreiber();
    for (const b of ["b1", "b2"]) quelleEinfuegen(schreibDb, b, "q1");
    const vorher = db.select().from(auditLog).all().length;
    meldungSetzen(schreibDb, { betreiberId: "b1", quelleId: "q1" }, "{}", 10);
    meldungSetzen(schreibDb, { betreiberId: "b1", quelleId: "q1" }, '{"a":2}', 20);
    expect(
      db
        .select()
        .from(quellen)
        .all()
        .map((q) => [q.betreiberId, q.meldung, q.gemeldetAm]),
    ).toEqual([
      ["b1", '{"a":2}', 20],
      ["b2", null, null],
    ]);
    expect(db.select().from(auditLog).all()).toHaveLength(vorher);
  });

  it("keep the newest check of a service and count each into its hour", () => {
    const { db, schreibDb } = zweiBetreiber();
    for (const b of ["b1", "b2"]) dienstEinfuegen(schreibDb, b, "d1");
    const zeile = {
      betreiberId: "b1",
      dienstId: "d1",
      zustand: "rot" as const,
      grund: "{}",
      seit: 1,
      geprueftAm: 1,
      zertifikatBis: null,
    };
    pruefungSetzen(schreibDb, zeile, 0);
    pruefungSetzen(schreibDb, { ...zeile, zustand: "gruen", geprueftAm: 2 }, 0);
    pruefungSetzen(schreibDb, { ...zeile, betreiberId: "b2" }, 0);
    expect(
      db
        .select()
        .from(dienstPruefungen)
        .all()
        .map((z) => [z.betreiberId, z.zustand, z.geprueftAm]),
    ).toEqual([
      ["b1", "gruen", 2],
      ["b2", "rot", 1],
    ]);
    expect(
      db
        .select()
        .from(dienstVerfuegbarkeit)
        .all()
        .map((z) => [z.betreiberId, z.gemessen, z.rot]),
    ).toEqual([
      ["b1", 2, 1],
      ["b2", 1, 1],
    ]);
  });

  it("keep and forget one finding, never another operator's", () => {
    const { db, schreibDb } = zweiBetreiber();
    const zeile: BefundZeile = {
      betreiberId: "b1",
      ziel: "dienst:d1",
      art: "stoerung",
      merkmal: "",
      schwere: "fehler",
      text: "alt",
      seit: 1,
      gemeldetAm: null,
    };
    befundSetzen(schreibDb, zeile);
    befundSetzen(schreibDb, { ...zeile, betreiberId: "b2" });
    befundSetzen(schreibDb, { ...zeile, text: "neu", gemeldetAm: 5, seit: 9 });
    expect(db.select().from(befunde).all()).toContainEqual({
      ...zeile,
      text: "neu",
      gemeldetAm: 5,
    });
    befundLoeschen(schreibDb, zeile);
    expect(
      db
        .select()
        .from(befunde)
        .all()
        .map((z) => z.betreiberId),
    ).toEqual(["b2"]);
  });
});
