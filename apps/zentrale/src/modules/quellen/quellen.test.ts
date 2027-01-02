import { STILL_NACH_MS } from "@steuerzentrale/planung";
import { describe, expect, it } from "vitest";
import { auditLog, dienste, ereignisse, tokens } from "../../db/schema.ts";
import { dienstEinfuegen, zweiBetreiber } from "../../testhilfen/betrieb.ts";
import { dienstZeilen } from "../dienste/lesen.ts";
import {
  meldungAnnehmen,
  quelleAnlegen,
  quelleEntfernen,
  quelleZumToken,
  tokenErneuern,
} from "./index.ts";
import { type Meldung, meldungSchema } from "./meldung.ts";

const T = Date.UTC(2026, 10, 23, 12);

const instanz = (name: string, teil: Partial<Meldung["instanzen"][number]> = {}) => ({
  name,
  adresse: `${name.toLowerCase()}.example.org`,
  pfad: "/health",
  zustand: "laeuft" as const,
  version: "1.0.0",
  sicherungAm: T,
  speicherBytes: 1,
  gesperrt: false,
  ...teil,
});

const umgebung = () => {
  const offen = zweiBetreiber();
  const { db, schreibDb } = offen;
  const kontext = (jetzt: number) => ({ betreiberId: "b1", akteur: "test", jetzt, grund: "Test" });
  const quelle = (name: string) => quelleAnlegen(schreibDb, kontext(T), name);
  const melden = (token: string, instanzen: Meldung["instanzen"], jetzt = T) => {
    const q = quelleZumToken(db, token, jetzt);
    if (!q) throw new Error("no server");
    meldungAnnehmen(db, schreibDb, q, { instanzen, pruefungen: [] }, jetzt);
  };
  const bestand = () => dienstZeilen(db, "b1").map((d) => [d.name, d.host, d.quelleId]);
  return { ...offen, kontext, quelle, melden, bestand };
};

describe("a report", () => {
  it("makes, renames and removes the services of its server, keeping their ids", () => {
    const u = umgebung();
    const { quelleId, token } = u.quelle("S1");
    u.melden(token, [instanz("A"), instanz("B")]);
    const [a] = dienstZeilen(u.db, "b1");
    u.melden(token, [instanz("A", { name: "Neu" })], T + 1);
    expect(u.bestand()).toEqual([["Neu", "a.example.org", quelleId]]);
    expect(dienstZeilen(u.db, "b1")[0]?.dienstId).toBe(a?.dienstId);
    expect(u.db.select().from(ereignisse).all()).toMatchObject([
      { art: "dienst_entfernt", schwere: "info", text: "B: vom Server S1 nicht mehr gemeldet" },
    ]);
  });

  it("writes nothing to the audit log when nothing changed", () => {
    const u = umgebung();
    const { token } = u.quelle("S1");
    u.melden(token, [instanz("A")]);
    const vorher = u.db.select().from(auditLog).all().length;
    u.melden(token, [instanz("A", { version: "2.0.0", sicherungAm: null })], T + 1);
    expect(u.db.select().from(auditLog).all()).toHaveLength(vorher);
  });

  it("leaves services entered by hand and those of another reporting server alone", () => {
    const u = umgebung();
    dienstEinfuegen(u.schreibDb, "b1", "a");
    const eins = u.quelle("S1");
    const zwei = u.quelle("S2");
    u.melden(eins.token, [instanz("X")]);
    u.melden(zwei.token, [instanz("X", { name: "Kapern" }), instanz("A")], T + 1);
    expect(u.bestand()).toEqual([
      ["A", "a.example.org", zwei.quelleId],
      ["Dienst a", "a.example.org", null],
      ["Kapern", "x.example.org", zwei.quelleId],
      ["X", "x.example.org", eins.quelleId],
    ]);
  });

  it("takes over the service of a server that fell silent, with its history: it moved", () => {
    const u = umgebung();
    const alt = u.quelle("Alt");
    const neu = u.quelle("Neu");
    u.melden(alt.token, [instanz("A")]);
    const [vorher] = dienstZeilen(u.db, "b1");
    u.melden(neu.token, [instanz("A")], T + STILL_NACH_MS);
    expect(dienstZeilen(u.db, "b1")).toMatchObject([
      { dienstId: vorher?.dienstId, quelleId: neu.quelleId },
    ]);
  });
});

describe("a server's token", () => {
  it("is stored as its hash only and opens its server", () => {
    const u = umgebung();
    const { quelleId, token } = u.quelle("S1");
    expect(JSON.stringify(u.db.select().from(tokens).all())).not.toContain(token);
    expect(quelleZumToken(u.db, token, T)?.quelleId).toBe(quelleId);
    expect(quelleZumToken(u.db, `${token}x`, T)).toBeUndefined();
  });

  it("is worthless at once after a renewal or with its server removed", () => {
    const u = umgebung();
    const { quelleId, token } = u.quelle("S1");
    u.melden(token, [instanz("A")]);
    const neu = tokenErneuern(u.db, u.schreibDb, u.kontext(T), quelleId) ?? "";
    expect(quelleZumToken(u.db, token, T)).toBeUndefined();
    expect(quelleZumToken(u.db, neu, T)?.quelleId).toBe(quelleId);
    expect(quelleEntfernen(u.db, u.schreibDb, u.kontext(T), quelleId)).toBe(true);
    expect(quelleZumToken(u.db, neu, T)).toBeUndefined();
    expect(u.bestand()).toEqual([]);
    expect(u.db.select().from(dienste).all()).toHaveLength(1);
    expect(quelleEntfernen(u.db, u.schreibDb, u.kontext(T), quelleId)).toBe(false);
  });
});

describe("meldungSchema", () => {
  const roh = (i: object) => ({
    schema: 1,
    instanzen: [{ name: "A", adresse: "https://a.example.org", zustand: "laeuft", ...i }],
  });

  it("fills what is missing and ignores what it does not know", () => {
    expect(meldungSchema.parse({ ...roh({ neues: 1 }), neu: true })).toEqual({
      schema: 1,
      instanzen: [
        {
          name: "A",
          adresse: "a.example.org",
          pfad: "/",
          zustand: "laeuft",
          version: null,
          sicherungAm: null,
          speicherBytes: null,
          gesperrt: false,
        },
      ],
      pruefungen: [],
    });
    expect(
      meldungSchema.parse(roh({ sicherungAm: "2026-11-23T13:00:00+01:00" })).instanzen[0],
    ).toMatchObject({ sicherungAm: T });
  });

  it.each<[string, unknown]>([
    ["another version", { ...roh({}), schema: 2 }],
    ["an address that is no public host", roh({ adresse: "http://a.example.org" })],
    ["an address with a port", roh({ adresse: "https://a.example.org:8443" })],
    ["an unknown state", roh({ zustand: "bunt" })],
    ["a date that is none", roh({ sicherungAm: "gestern" })],
    ["an address twice", { schema: 1, instanzen: [...roh({}).instanzen, ...roh({}).instanzen] }],
  ])("refuses %s", (_name, wert) => {
    expect(meldungSchema.safeParse(wert).success).toBe(false);
  });
});
