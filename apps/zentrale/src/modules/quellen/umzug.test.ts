import { STILL_NACH_MS } from "@steuerzentrale/planung";
import { expect, it } from "vitest";
import { zweiBetreiber } from "../../testhilfen/betrieb.ts";
import { dienstZeilen } from "../dienste/lesen.ts";
import { meldungAnnehmen, quelleAnlegen, quelleZumToken } from "./index.ts";

const T = Date.UTC(2026, 10, 23, 12);

it("takes the service over once the old server is silent, also when both reported it for a while", () => {
  const { db, schreibDb } = zweiBetreiber();
  const quelle = (name: string) =>
    quelleAnlegen(schreibDb, { betreiberId: "b1", akteur: "test", jetzt: T, grund: "Test" }, name);
  const alt = quelle("Alt");
  const neu = quelle("Neu");
  const melden = (token: string, jetzt: number) => {
    const q = quelleZumToken(db, token, jetzt);
    if (!q) throw new Error("no server");
    const instanz = {
      name: "A",
      adresse: "a.example.org",
      pfad: "/",
      zustand: "laeuft" as const,
      version: null,
      sicherungAm: null,
      speicherBytes: null,
      gesperrt: false,
    };
    meldungAnnehmen(db, schreibDb, q, { instanzen: [instanz], pruefungen: [] }, jetzt);
  };
  melden(alt.token, T);
  const vorher = dienstZeilen(db, "b1")[0]?.dienstId;
  melden(neu.token, T + 60_000);
  melden(neu.token, T + STILL_NACH_MS);
  expect(dienstZeilen(db, "b1").map((d) => [d.dienstId, d.quelleId])).toEqual([
    [vorher, neu.quelleId],
  ]);
});
