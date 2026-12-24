import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import {
  benachrichtigungEinstellungen,
  betreiber,
  dienste,
  dienstVerfuegbarkeit,
  einladungen,
  empfaenger,
  ereignisse,
  geheimnisse,
  mitglieder,
  quellen,
  tokens,
  zustellungen,
} from "../../db/schema.ts";

/**
 * The tables `schreiben` may write, with the columns that name one row besides `betreiber_id`, and
 * the column the retention run (src/modules/aufbewahrung) deletes by. A table missing here cannot be
 * written through the audit log; the audit log itself is not here: it is only appended to.
 */
export const tabellen = {
  betreiber: { tabelle: betreiber, schluessel: [] as string[], zeit: undefined },
  ereignisse: { tabelle: ereignisse, schluessel: ["ereignisId"], zeit: ereignisse.zeitpunkt },
  geheimnisse: { tabelle: geheimnisse, schluessel: ["geheimnisId"], zeit: undefined },
  tokens: { tabelle: tokens, schluessel: ["tokenId"], zeit: undefined },
  mitglieder: { tabelle: mitglieder, schluessel: ["nutzerId"], zeit: undefined },
  einladungen: { tabelle: einladungen, schluessel: ["einladungId"], zeit: undefined },
  quellen: { tabelle: quellen, schluessel: ["quelleId"], zeit: undefined },
  dienste: { tabelle: dienste, schluessel: ["dienstId"], zeit: undefined },
  dienstVerfuegbarkeit: {
    tabelle: dienstVerfuegbarkeit,
    schluessel: ["dienstId", "stunde"],
    zeit: dienstVerfuegbarkeit.stunde,
  },
  benachrichtigungEinstellungen: {
    tabelle: benachrichtigungEinstellungen,
    schluessel: [] as string[],
    zeit: undefined,
  },
  empfaenger: { tabelle: empfaenger, schluessel: ["empfaengerId"], zeit: undefined },
  zustellungen: {
    tabelle: zustellungen,
    schluessel: ["zustellungId"],
    zeit: zustellungen.angelegtAm,
  },
} satisfies Record<
  string,
  { tabelle: SQLiteTable; schluessel: string[]; zeit: SQLiteColumn | undefined }
>;

export type TabellenName = keyof typeof tabellen;

/**
 * Encrypted columns, which the append-only audit log records only as changed: a ciphertext kept
 * there forever would still open with a key that was rotated away because it leaked
 */
export const verschluesselteSpalten: Partial<Record<TabellenName, readonly string[]>> = {
  geheimnisse: ["wert"],
  empfaenger: ["geheim"],
};
/** Columns the audit log records only as set: a token's hash */
export const ausgelasseneSpalten: Partial<Record<TabellenName, readonly string[]>> = {
  tokens: ["hash"],
};
export type Tabelle<N extends TabellenName> = (typeof tabellen)[N]["tabelle"];

/** The tables with a column the retention run deletes by */
export type AufbewahrteTabelle = {
  [N in TabellenName]: (typeof tabellen)[N]["zeit"] extends SQLiteColumn ? N : never;
}[TabellenName];
