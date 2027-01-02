import { randomUUID } from "node:crypto";
import type { Db, SchreibDb } from "../../db/oeffnen.ts";
import { type Kontext, schreiben } from "../audit/index.ts";
import { dienstZeileLesen } from "./lesen.ts";

/*
 * Services entered by hand: made, changed and removed through `schreiben`. Those a server reports
 * follow its reports (modules/quellen) and are refused here: the next report would undo a change.
 */

/** What the operator enters; host and path already checked (adresse.ts) */
export type DienstDaten = { name: string; host: string; pfad: string };

export type Ergebnis =
  | { ok: true; dienstId: string }
  | { ok: false; grund: "kein_dienst" | "gemeldet" };

export const dienstAnlegen = (
  schreibDb: SchreibDb,
  kontext: Kontext,
  daten: DienstDaten,
): Ergebnis => {
  const dienstId = randomUUID();
  const { betreiberId, jetzt } = kontext;
  schreiben(schreibDb, kontext, "dienst.anlegen", (s) =>
    s.einfuegen("dienste", { betreiberId, dienstId, ...daten, angelegtAm: jetzt }),
  );
  return { ok: true, dienstId };
};

/** Changes (`daten`) or removes (null) a service entered by hand */
export const dienstAendern = (
  db: Db,
  schreibDb: SchreibDb,
  kontext: Kontext,
  dienstId: string,
  daten: DienstDaten | null,
): Ergebnis => {
  const zeile = dienstZeileLesen(db, kontext.betreiberId, dienstId);
  if (!zeile) return { ok: false, grund: "kein_dienst" };
  if (zeile.quelleId !== null) return { ok: false, grund: "gemeldet" };
  schreiben(schreibDb, kontext, daten ? "dienst.aendern" : "dienst.entfernen", (s) =>
    s.aendern("dienste", { dienstId }, daten ?? { entferntAm: kontext.jetzt }),
  );
  return { ok: true, dienstId };
};
