import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { user } from "../../db/auth-schema.ts";
import type { Db } from "../../db/oeffnen.ts";
import { auditLog, quellen } from "../../db/schema.ts";
import {
  ausgelasseneSpalten,
  type TabellenName,
  tabellen,
  verschluesselteSpalten,
} from "../audit/tabellen.ts";
import { einer } from "./ereignisse.ts";
import { type Marke, type Seite, seiteBilden } from "./seite.ts";
import { type ZielVerweis, zielVerweise } from "./ziele.ts";

/*
 * The audit log page by page (BAULISTE.md Z-406), newest first by its number, which only grows: a
 * new entry never moves an old one to another page. What an entry holds is shown as `schreiben`
 * stored it, and once more filtered on the way out: encrypted and left-out columns stay marked, and
 * any text longer than AUSGELASSEN_AB is left out, whatever an older entry may hold.
 */

export type AuditFilter = { akteur?: string[]; aktion?: string[]; ziel?: string[] };

/** Who acted: a person of the operator, a reporting server, or the Zentrale itself */
export type Akteur =
  | { art: "person"; id: string; name: string }
  | { art: "quelle"; id: string; name: string }
  | { art: "zentrale"; id: string };

export type AuditZeile = {
  nummer: number;
  zeitpunkt: number;
  akteur: Akteur;
  aktion: string;
  ziel: string;
  /** The target's page and name, if it has one */
  verweis: ZielVerweis | null;
  grund: string;
  inhalt: unknown;
};

/** A text this long is no field a person reads in the log */
export const AUSGELASSEN_AB = 1000;

const tabelleVon = (ziel: string): TabellenName | undefined => {
  const name = ziel.split(":")[0] ?? "";
  return name in tabellen ? (name as TabellenName) : undefined;
};

const ausgelassen = (tabelle: TabellenName | undefined): readonly string[] =>
  (tabelle && ausgelasseneSpalten[tabelle]) ?? [];

const wertZeigen = (tabelle: TabellenName | undefined, feld: string, wert: unknown): unknown => {
  if (tabelle && verschluesselteSpalten[tabelle]?.includes(feld)) return "[verschlüsselt]";
  if (ausgelassen(tabelle).includes(feld)) return "[ausgelassen]";
  if (typeof wert === "string" && wert.length > AUSGELASSEN_AB) return "[ausgelassen]";
  return wert;
};

const zeileZeigen = (tabelle: TabellenName | undefined, zeile: unknown): unknown =>
  zeile && typeof zeile === "object" && !Array.isArray(zeile)
    ? Object.fromEntries(
        Object.entries(zeile).map(([feld, wert]) => [feld, wertZeigen(tabelle, feld, wert)]),
      )
    : zeile;

/** An entry's content as the API shows it (`zeile` of an insert or delete, `werte` of a change) */
export const inhaltZeigen = (ziel: string, text: string): unknown => {
  const tabelle = tabelleVon(ziel);
  let inhalt: unknown;
  try {
    inhalt = JSON.parse(text);
  } catch {
    return "[ausgelassen]";
  }
  if (!inhalt || typeof inhalt !== "object" || Array.isArray(inhalt))
    return wertZeigen(undefined, "", inhalt);
  return Object.fromEntries(
    Object.entries(inhalt).map(([feld, wert]) => [
      feld,
      feld === "zeile" || feld === "werte"
        ? zeileZeigen(tabelle, wert)
        : wertZeigen(undefined, feld, wert),
    ]),
  );
};

/** How a reporting server names itself as the actor (modules/quellen) */
const QUELLE = "quelle:";

/** The names of the people and servers on a page, servers of this operator only */
const namen = (db: Db, betreiberId: string, akteure: string[]) => {
  const ids = akteure.filter((a) => a.startsWith(QUELLE)).map((a) => a.slice(QUELLE.length));
  const qu = db
    .select({ id: quellen.quelleId, name: quellen.name })
    .from(quellen)
    .where(and(eq(quellen.betreiberId, betreiberId), inArray(quellen.quelleId, ids)))
    .all();
  const pe = db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(inArray(user.id, akteure))
    .all();
  return {
    quelle: new Map(qu.map((s) => [s.id, s.name])),
    person: new Map(pe.map((p) => [p.id, p.name])),
  };
};

const akteurVon = (akteur: string, n: ReturnType<typeof namen>): Akteur => {
  if (akteur.startsWith(QUELLE)) {
    const id = akteur.slice(QUELLE.length);
    return { art: "quelle", id, name: n.quelle.get(id) ?? id };
  }
  const name = n.person.get(akteur);
  return name === undefined ? { art: "zentrale", id: akteur } : { art: "person", id: akteur, name };
};

export const auditSeite = (
  db: Db,
  betreiberId: string,
  filter: AuditFilter,
  marke: Marke | undefined,
  groesse: number,
): Seite<AuditZeile> => {
  const zeilen = db
    .select()
    .from(auditLog)
    .where(
      and(
        eq(auditLog.betreiberId, betreiberId),
        einer(auditLog.akteur, filter.akteur),
        einer(auditLog.aktion, filter.aktion),
        einer(auditLog.ziel, filter.ziel),
        marke === undefined ? undefined : lt(auditLog.nummer, marke.wert),
      ),
    )
    .orderBy(desc(auditLog.nummer))
    .limit(groesse + 1)
    .all();
  const n = namen(db, betreiberId, [...new Set(zeilen.map((z) => z.akteur))]);
  const verweise = zielVerweise(
    db,
    betreiberId,
    zeilen.map((z) => z.ziel),
  );
  return seiteBilden(
    zeilen,
    groesse,
    (z) => ({ wert: z.nummer, id: "" }),
    (z): AuditZeile => ({
      nummer: z.nummer,
      zeitpunkt: z.zeitpunkt,
      akteur: akteurVon(z.akteur, n),
      aktion: z.aktion,
      ziel: z.ziel,
      verweis: verweise.get(z.ziel) ?? null,
      grund: z.grund,
      inhalt: inhaltZeigen(z.ziel, z.inhalt),
    }),
  );
};
