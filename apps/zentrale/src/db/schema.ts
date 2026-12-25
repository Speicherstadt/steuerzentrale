import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { ROLLEN } from "../auth/rollen.ts";
import { SCHWEREN } from "./schema-benachrichtigungen.ts";

/*
 * The tables of the Zentrale. Every table with data of an operator carries `betreiber_id`
 * (docs/entwicklung.md); exempt are only Better Auth's tables and the migrations' own bookkeeping (src/db/migrieren.ts). Instants are UTC milliseconds.
 */

/**
 * The operator, exactly one per Zentrale. `betreiber_id` is the id of
 * the operator's organization in Better Auth (docs/anmeldung.md)
 */
export const betreiber = sqliteTable("betreiber", {
  betreiberId: text("betreiber_id").primaryKey(),
  name: text("name").notNull(),
  angelegtAm: integer("angelegt_am").notNull(),
});

/** Append-only (triggers in the migration): who did what to which target, when and why */
export const auditLog = sqliteTable(
  "audit_log",
  {
    nummer: integer("nummer").primaryKey({ autoIncrement: true }),
    betreiberId: text("betreiber_id").notNull(),
    zeitpunkt: integer("zeitpunkt").notNull(),
    akteur: text("akteur").notNull(),
    aktion: text("aktion").notNull(),
    ziel: text("ziel").notNull(),
    grund: text("grund").notNull(),
    inhalt: text("inhalt").notNull(),
  },
  (t) => [index("audit_log_betreiber").on(t.betreiberId, t.zeitpunkt)],
);

/** Something that happened (a finding that began or ended); kept 13 months */
export const ereignisse = sqliteTable(
  "ereignisse",
  {
    betreiberId: text("betreiber_id").notNull(),
    ereignisId: text("ereignis_id").notNull(),
    zeitpunkt: integer("zeitpunkt").notNull(),
    art: text("art").notNull(),
    schwere: text("schwere", { enum: SCHWEREN }).notNull(),
    ziel: text("ziel").notNull(),
    text: text("text").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.betreiberId, t.ereignisId] }),
    index("ereignisse_zeitpunkt").on(t.zeitpunkt),
  ],
);

/**
 * A secret of an operator (the SMTP password), encrypted
 * with STEUERZENTRALE_SECRET_KEY (src/modules/geheim); `wert` never holds plain text
 */
export const geheimnisse = sqliteTable(
  "geheimnisse",
  {
    betreiberId: text("betreiber_id").notNull(),
    geheimnisId: text("geheimnis_id").notNull(),
    zweck: text("zweck").notNull(),
    wert: text("wert").notNull(),
    geaendertAm: integer("geaendert_am").notNull(),
  },
  (t) => [primaryKey({ columns: [t.betreiberId, t.geheimnisId] })],
);

/**
 * A token stored only as its SHA-256 (of reporting servers and invitations): whoever reads the
 * database cannot use it
 */
export const tokens = sqliteTable(
  "tokens",
  {
    betreiberId: text("betreiber_id").notNull(),
    tokenId: text("token_id").notNull(),
    zweck: text("zweck").notNull(),
    hash: text("hash").notNull().unique(),
    gueltigBis: integer("gueltig_bis"),
    angelegtAm: integer("angelegt_am").notNull(),
  },
  (t) => [primaryKey({ columns: [t.betreiberId, t.tokenId] })],
);

/**
 * A person's membership of an operator with its role (inhaber, mitglied): the mirror of
 * Better Auth's `member`, written through `schreiben`, so every membership and role change stands in
 * the audit log; the routes read the role from here (src/routes/zugang.ts)
 */
export const mitglieder = sqliteTable(
  "mitglieder",
  {
    betreiberId: text("betreiber_id").notNull(),
    nutzerId: text("nutzer_id").notNull(),
    rolle: text("rolle", { enum: ROLLEN }).notNull(),
    angelegtAm: integer("angelegt_am").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.betreiberId, t.nutzerId] }),
    index("mitglieder_nutzer").on(t.nutzerId),
  ],
);

/**
 * An invitation by link into an operator with a role; its token is a row in `tokens` with the same
 * id (only the hash), removed when the invitation is accepted or withdrawn
 */
export const einladungen = sqliteTable(
  "einladungen",
  {
    betreiberId: text("betreiber_id").notNull(),
    einladungId: text("einladung_id").notNull(),
    rolle: text("rolle", { enum: ROLLEN }).notNull(),
    gueltigBis: integer("gueltig_bis").notNull(),
    angelegtVon: text("angelegt_von").notNull(),
    angelegtAm: integer("angelegt_am").notNull(),
    angenommenVon: text("angenommen_von"),
    angenommenAm: integer("angenommen_am"),
  },
  (t) => [primaryKey({ columns: [t.betreiberId, t.einladungId] })],
);

// Notifications: mail server, recipients and the outbox of deliveries
export * from "./schema-benachrichtigungen.ts";
// Reporting servers, services, their checks from outside, availability and findings
export * from "./schema-dienste.ts";
