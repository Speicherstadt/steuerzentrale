import { describe, expect, it } from "vitest";
import { auditLog, betreiber, ereignisse } from "../../db/schema.ts";
import { testDatenbank } from "../../db/test-db.ts";
import { type Kontext, schreiben } from "./schreiben.ts";

const kontext: Kontext = { betreiberId: "b1", akteur: "konto-1", jetzt: 1000, grund: "Test" };

const mitBetreiber = () => {
  const offen = testDatenbank();
  schreiben(offen.schreibDb, kontext, "betreiber.anlegen", (s) =>
    s.einfuegen("betreiber", { betreiberId: "b1", name: "Eins", angelegtAm: 1000 }),
  );
  return offen;
};

const ereignis = (id: string, zeitpunkt = 1000, betreiberId = "b1") => ({
  betreiberId,
  ereignisId: id,
  zeitpunkt,
  art: "a",
  schwere: "info" as const,
  ziel: "z",
  text: "Zeile",
});

describe("schreiben", () => {
  it("appends actor, time, action, target and reason with every insert", () => {
    const { db } = mitBetreiber();
    expect(db.select().from(auditLog).all()).toEqual([
      expect.objectContaining({
        betreiberId: "b1",
        zeitpunkt: 1000,
        akteur: "konto-1",
        aktion: "betreiber.anlegen",
        ziel: "betreiber",
        grund: "Test",
      }),
    ]);
  });

  it("records changes and deletions with their target", () => {
    const { db, schreibDb } = mitBetreiber();
    schreiben(schreibDb, kontext, "test", (s) => {
      s.einfuegen("ereignisse", ereignis("x"));
      s.aendern("ereignisse", { ereignisId: "x" }, { text: "neu" });
      s.loeschen("ereignisse", { ereignisId: "x" });
    });
    const eintraege = db.select().from(auditLog).all().slice(1);
    expect(eintraege.map((e) => [e.ziel, JSON.parse(e.inhalt).art])).toEqual([
      ["ereignisse:x", "einfuegen"],
      ["ereignisse:x", "aendern"],
      ["ereignisse:x", "loeschen"],
    ]);
    expect(db.select().from(ereignisse).all()).toEqual([]);
  });

  it("takes back rows and entries together when the transaction fails midway", () => {
    const { db, schreibDb } = mitBetreiber();
    expect(() =>
      schreiben(schreibDb, kontext, "test", (s) => {
        s.einfuegen("ereignisse", ereignis("x"));
        throw new Error("mitten drin");
      }),
    ).toThrow("mitten drin");
    expect(db.select().from(ereignisse).all()).toEqual([]);
    expect(db.select().from(auditLog).all()).toHaveLength(1);
  });

  it("refuses a row of another operator", () => {
    const { schreibDb } = mitBetreiber();
    expect(() =>
      schreiben(schreibDb, kontext, "test", (s) =>
        s.einfuegen("ereignisse", ereignis("x", 1, "b2")),
      ),
    ).toThrow("row of another operator");
  });

  it("does not change or delete a row of another operator", () => {
    const { db, schreibDb } = mitBetreiber();
    const fremd = { ...kontext, betreiberId: "b2" };
    schreiben(schreibDb, fremd, "betreiber.anlegen", (s) =>
      s.einfuegen("betreiber", { betreiberId: "b2", name: "Zwei", angelegtAm: 1 }),
    );
    schreiben(schreibDb, fremd, "test", (s) => s.einfuegen("ereignisse", ereignis("x", 1, "b2")));
    expect(() =>
      schreiben(schreibDb, kontext, "test", (s) =>
        s.aendern("ereignisse", { ereignisId: "x" }, { text: "!" }),
      ),
    ).toThrow("expected one row, found 0");
    expect(() =>
      schreiben(schreibDb, kontext, "test", (s) => s.loeschen("ereignisse", { ereignisId: "x" })),
    ).toThrow("expected one row, found 0");
    expect(db.select().from(ereignisse).all()).toEqual([
      expect.objectContaining({ text: "Zeile" }),
    ]);
  });

  it("refuses a change without the full key", () => {
    const { schreibDb } = mitBetreiber();
    expect(() =>
      schreiben(schreibDb, kontext, "test", (s) => s.loeschen("ereignisse", {})),
    ).toThrow("key ereignisId missing");
  });

  it("keeps the operator id of a row when a change names another", () => {
    const { db, schreibDb } = mitBetreiber();
    schreiben(schreibDb, kontext, "test", (s) => {
      s.einfuegen("ereignisse", ereignis("x"));
      s.aendern("ereignisse", { ereignisId: "x" }, { betreiberId: "b2", text: "neu" });
    });
    expect(db.select().from(ereignisse).all()).toEqual([
      expect.objectContaining({ betreiberId: "b1", text: "neu" }),
    ]);
  });
});

describe("audit log", () => {
  it("cannot be changed or deleted, not even over the writable connection", () => {
    const { sqlite, db } = mitBetreiber();
    expect(() => sqlite.run("UPDATE audit_log SET grund = 'anders'")).toThrow("append-only");
    expect(() => sqlite.run("DELETE FROM audit_log")).toThrow("append-only");
    expect(db.select().from(auditLog).all()).toHaveLength(1);
    expect(db.select().from(betreiber).all()).toHaveLength(1);
  });
});
