import { expect, it } from "vitest";
import { ereignisse } from "../../db/schema.ts";
import { zweiBetreiber } from "../../testhilfen/betrieb.ts";
import { ergebnisAnnehmen } from "../aussen/pruefen.ts";
import { befundeFortschreiben } from "../befunde/index.ts";
import { dienstZeilen } from "../dienste/lesen.ts";
import { meldungAnnehmen, quelleAnlegen, quelleZumToken } from "./index.ts";

const T = Date.UTC(2026, 10, 23, 12);
const MIN = 60_000;
const umgebung = () => {
  const { db, schreibDb } = zweiBetreiber();
  const quelle = (name: string) =>
    quelleAnlegen(schreibDb, { betreiberId: "b1", akteur: "test", jetzt: T, grund: "Test" }, name);
  const melden = (
    token: string,
    jetzt: number,
    zustand: "laeuft" | "gestoppt" = "laeuft",
    seit = 0,
  ) => {
    const q = quelleZumToken(db, token, jetzt);
    if (!q) throw new Error("no server");
    const instanz = {
      name: "A",
      adresse: "a.example.org",
      pfad: "/",
      zustand,
      version: null,
      sicherungAm: jetzt,
      speicherBytes: null,
      gesperrt: false,
    };
    meldungAnnehmen(db, schreibDb, q, { instanzen: [instanz], pruefungen: [] }, jetzt, seit);
  };
  const arten = () =>
    db
      .select()
      .from(ereignisse)
      .all()
      .map((e) => `${e.art}: ${e.text}`);
  return { db, schreibDb, quelle, melden, arten };
};

it("keeps the moved service's history when the old server reports once more", () => {
  const u = umgebung();
  const alt = u.quelle("Alt");
  const neu = u.quelle("Neu");
  u.melden(alt.token, T);
  const vorher = dienstZeilen(u.db, "b1")[0]?.dienstId;
  u.melden(neu.token, T + 15 * MIN);
  expect(dienstZeilen(u.db, "b1").map((d) => [d.dienstId, d.quelleId])).toEqual([
    [vorher, neu.quelleId],
  ]);
  // the old server is started once more, then off for good
  for (let m = 20; m <= 80; m += 5) {
    u.melden(neu.token, T + m * MIN);
    if (m === 60) u.melden(alt.token, T + m * MIN);
  }
  expect(dienstZeilen(u.db, "b1").map((d) => [d.dienstId, d.quelleId])).toEqual([
    [vorher, neu.quelleId],
  ]);
});

it("does not say a service is no longer reported by the server that just reported it", () => {
  const u = umgebung();
  const alt = u.quelle("Alt");
  const neu = u.quelle("Neu");
  u.melden(alt.token, T);
  u.melden(neu.token, T + MIN);
  u.melden(neu.token, T + 15 * MIN);
  expect(u.arten()).toEqual([]);
});

it("does not call a stopped app fixed because the Zentrale was away", () => {
  const u = umgebung();
  const s = u.quelle("S");
  u.melden(s.token, T, "gestoppt");
  const d = { betreiberId: "b1", dienstId: dienstZeilen(u.db, "b1")[0]?.dienstId ?? "" };
  const gruen = (jetzt: number) =>
    ergebnisAnnehmen(
      u,
      d,
      {
        dns: { ok: true, a: [], aaaa: [] },
        tls: { ok: true, gueltigBis: T + 9e9 },
        http: { ok: true, status: 200, ms: 1 },
      },
      jetzt,
    );
  const lauf = (jetzt: number, laeuftSeit: number) =>
    befundeFortschreiben({
      db: u.db,
      schreibDb: u.schreibDb,
      now: () => jetzt,
      laeuftSeit,
      log: () => {},
    });
  gruen(T);
  lauf(T, T - 1);
  gruen(T + 6 * MIN);
  lauf(T + 6 * MIN, T - 1);
  expect(u.arten()).toEqual(["stoerung: A: App ist gestoppt"]);
  const neustart = T + 60 * MIN;
  gruen(neustart + MIN);
  lauf(neustart + MIN, neustart);
  u.melden(s.token, neustart + 3 * MIN, "gestoppt", neustart);
  gruen(neustart + 10 * MIN);
  lauf(neustart + 4 * MIN, neustart);
  lauf(neustart + 10 * MIN, neustart);
  expect(u.arten()).toEqual(["stoerung: A: App ist gestoppt"]);
});
