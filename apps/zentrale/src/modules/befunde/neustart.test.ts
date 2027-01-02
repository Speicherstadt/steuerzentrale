import { STILL_NACH_MS } from "@steuerzentrale/planung";
import { describe, expect, it } from "vitest";
import { ereignisse } from "../../db/schema.ts";
import { zweiBetreiber } from "../../testhilfen/betrieb.ts";
import { meldungAnnehmen, quelleAnlegen, quelleZumToken } from "../quellen/index.ts";
import { befundeFortschreiben } from "./index.ts";

const T = Date.UTC(2026, 10, 23, 12);
const MINUTE = 60_000;
const STUNDE = 60 * MINUTE;

const umgebung = () => {
  const { db, schreibDb } = zweiBetreiber();
  const kontext = { betreiberId: "b1", akteur: "test", jetzt: T, grund: "Test" };
  const { token } = quelleAnlegen(schreibDb, kontext, "S1");
  const melden = (jetzt: number) => {
    const q = quelleZumToken(db, token, jetzt);
    if (!q) throw new Error("no server");
    const instanz = {
      name: "Wiki",
      adresse: "wiki.example.org",
      pfad: "/",
      zustand: "laeuft" as const,
      version: null,
      sicherungAm: jetzt - STUNDE,
      speicherBytes: null,
      gesperrt: false,
    };
    meldungAnnehmen(db, schreibDb, q, { instanzen: [instanz], pruefungen: [] }, jetzt);
  };
  const lauf = (jetzt: number, laeuftSeit: number) =>
    befundeFortschreiben({ db, schreibDb, now: () => jetzt, laeuftSeit, log: () => {} });
  const arten = () =>
    db
      .select()
      .from(ereignisse)
      .all()
      .map((e) => e.art);
  return { melden, lauf, arten };
};

describe("findings after a restart of the Zentrale", () => {
  it("keep a server's silence: it still does not report", () => {
    const u = umgebung();
    u.melden(T);
    u.lauf(T + STILL_NACH_MS, T);
    expect(u.arten()).toEqual(["still"]);
    const neustart = T + STUNDE;
    u.lauf(neustart + MINUTE / 2, neustart);
    u.lauf(neustart + STILL_NACH_MS, neustart);
    expect(u.arten()).toEqual(["still"]);
  });

  it("do not call a backup old by a report from before the Zentrale was away", () => {
    const u = umgebung();
    u.melden(T);
    const neustart = T + 48 * STUNDE;
    u.lauf(neustart + MINUTE / 2, neustart);
    u.melden(neustart + MINUTE);
    u.lauf(neustart + 2 * MINUTE, neustart);
    expect(u.arten()).toEqual([]);
  });
});
