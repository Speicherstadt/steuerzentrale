import { STILL_NACH_MS } from "@steuerzentrale/planung";
import { describe, expect, it } from "vitest";
import { befunde, ereignisse } from "../../db/schema.ts";
import { dienstEinfuegen, zweiBetreiber } from "../../testhilfen/betrieb.ts";
import { ergebnisAnnehmen } from "../aussen/pruefen.ts";
import { dienstAendern } from "../dienste/index.ts";
import { meldungAnnehmen, quelleAnlegen, quelleZumToken } from "../quellen/index.ts";
import type { Meldung } from "../quellen/meldung.ts";
import { befundeFortschreiben, befundeLesen } from "./index.ts";

const T = Date.UTC(2026, 10, 23, 12);
const MINUTE = 60_000;
const ENDE = T + 60 * 86_400_000;

const umgebung = () => {
  const { db, schreibDb } = zweiBetreiber();
  const uhr = { ms: T };
  const deps = { db, schreibDb, now: () => uhr.ms, laeuftSeit: T, log: () => {} };
  const dienst = { betreiberId: "b1", dienstId: "d1" };
  const pruefen = (status: number, gueltigBis = ENDE) =>
    ergebnisAnnehmen(
      deps,
      dienst,
      {
        dns: { ok: true, a: [], aaaa: [] },
        tls: { ok: true, gueltigBis },
        http: { ok: true, status, ms: 1 },
      },
      uhr.ms,
    );
  /** `minuten` of the loop, with a check each when `status` is given */
  const laufen = (minuten: number, status?: number, gueltigBis?: number) => {
    for (let m = 0; m < minuten; m += 1) {
      if (status !== undefined) pruefen(status, gueltigBis);
      befundeFortschreiben(deps);
      uhr.ms += MINUTE;
    }
  };
  const arten = () =>
    db
      .select()
      .from(ereignisse)
      .all()
      .map((e) => [e.art, e.schwere]);
  return { db, schreibDb, uhr, deps, laufen, arten };
};

describe("findings", () => {
  it("count once they lasted: one event at the beginning, one at the end", () => {
    const u = umgebung();
    dienstEinfuegen(u.schreibDb, "b1", "d1", { name: "Wiki", angelegtAm: T });
    u.laufen(5, 503);
    expect(u.arten()).toEqual([]);
    expect(befundeLesen(u.db, "b1")).toEqual([]);
    u.laufen(20, 503);
    expect(u.arten()).toEqual([["stoerung", "fehler"]]);
    expect(befundeLesen(u.db, "b1")).toEqual([
      {
        ziel: "dienst:d1",
        art: "stoerung",
        merkmal: "",
        schwere: "fehler",
        text: "Wiki: von außen nicht erreichbar (Antwort HTTP 503)",
        seit: T,
      },
    ]);
    expect(befundeLesen(u.db, "b2")).toEqual([]);
    u.laufen(2, 200);
    expect(u.arten()).toEqual([
      ["stoerung", "fehler"],
      ["stoerung_behoben", "info"],
    ]);
    expect(befundeLesen(u.db, "b1")).toEqual([]);
  });

  it("that end before they count leave no trace", () => {
    const u = umgebung();
    dienstEinfuegen(u.schreibDb, "b1", "d1", { angelegtAm: T });
    u.laufen(3, 503);
    u.laufen(10, 200);
    expect(u.arten()).toEqual([]);
    expect(u.db.select().from(befunde).all()).toEqual([]);
  });

  it("stay while the check from outside is missing, and vanish without a fix when removed", () => {
    const u = umgebung();
    dienstEinfuegen(u.schreibDb, "b1", "d1", { angelegtAm: T });
    u.laufen(10, 503);
    u.laufen(30);
    expect(u.arten()).toEqual([["stoerung", "fehler"]]);
    const kontext = { betreiberId: "b1", akteur: "test", jetzt: u.uhr.ms, grund: "Test" };
    dienstAendern(u.db, u.schreibDb, kontext, "d1", null);
    u.laufen(1);
    expect(u.arten()).toEqual([["stoerung", "fehler"]]);
    expect(u.db.select().from(befunde).all()).toEqual([]);
  });

  it("keep an ending certificate through a check that sees none", () => {
    const u = umgebung();
    dienstEinfuegen(u.schreibDb, "b1", "d1", { angelegtAm: T });
    u.laufen(1, 200, T + 86_400_000);
    ergebnisAnnehmen(
      u.deps,
      { betreiberId: "b1", dienstId: "d1" },
      { dns: { ok: false, fehler: "ENOTFOUND" } },
      u.uhr.ms,
    );
    u.laufen(1);
    expect(u.arten()).toEqual([["zertifikat", "warn"]]);
  });

  it("about a server: its failed checks one by one, then its silence, then all ends", () => {
    const u = umgebung();
    const kontext = { betreiberId: "b1", akteur: "test", jetzt: T, grund: "Test" };
    const { token } = quelleAnlegen(u.schreibDb, kontext, "S1");
    const melden = (pruefungen: Meldung["pruefungen"]) => {
      const q = quelleZumToken(u.db, token, u.uhr.ms);
      if (!q) throw new Error("no server");
      meldungAnnehmen(u.db, u.schreibDb, q, { instanzen: [], pruefungen }, u.uhr.ms);
    };
    const kaputt = [
      { name: "RAM", ok: false, text: "95 %" },
      { name: "Platte", ok: false, text: "90 %" },
    ];
    for (let n = 0; n < 3; n += 1) {
      melden(kaputt);
      u.laufen(5);
    }
    expect(u.arten()).toEqual([
      ["pruefung", "warn"],
      ["pruefung", "warn"],
    ]);
    u.laufen(STILL_NACH_MS / MINUTE);
    expect(befundeLesen(u.db, "b1").map((b) => [b.art, b.merkmal])).toEqual([
      ["still", ""],
      ["pruefung", "Platte"],
      ["pruefung", "RAM"],
    ]);
    melden(kaputt.slice(0, 1));
    u.laufen(1);
    expect(u.arten().slice(2)).toEqual([
      ["still", "fehler"],
      ["pruefung_behoben", "info"],
      ["still_behoben", "info"],
    ]);
  });
});
