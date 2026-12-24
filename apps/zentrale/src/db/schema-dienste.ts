import { BEFUND_ARTEN } from "@steuerzentrale/planung";
import { foreignKey, index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { SCHWEREN } from "./schema-benachrichtigungen.ts";

/*
 * What the Zentrale shows, re-exported by schema.ts. Reporting servers and services are written
 * through `schreiben`; reports, checks, hourly counts and findings are measurements, written only
 * by modules/audit/messwerte.ts.
 */

/** The result of a check from outside (packages/planung, `aussenBewerten`) */
export const AUSSEN_ZUSTAENDE = ["gruen", "rot"] as const;

/**
 * A server that reports its instances (docs/meldung.md); its token is the row in `tokens` with the
 * same id. `meldung` is the newest report as JSON, `gemeldet_am` when it came. A removed one keeps
 * its row, so events and the audit log still name it.
 */
export const quellen = sqliteTable(
  "quellen",
  {
    betreiberId: text("betreiber_id").notNull(),
    quelleId: text("quelle_id").notNull(),
    name: text("name").notNull(),
    angelegtAm: integer("angelegt_am").notNull(),
    entferntAm: integer("entfernt_am"),
    gemeldetAm: integer("gemeldet_am"),
    meldung: text("meldung"),
  },
  (t) => [primaryKey({ columns: [t.betreiberId, t.quelleId] })],
);

/**
 * A service: its name, its public host (the address is `https://<host>` on port 443) and the path
 * of its health check. With `quelle_id` it comes from that server's report, without it was entered
 * by hand. A removed one keeps its row; it is no longer checked or listed.
 */
export const dienste = sqliteTable(
  "dienste",
  {
    betreiberId: text("betreiber_id").notNull(),
    dienstId: text("dienst_id").notNull(),
    quelleId: text("quelle_id"),
    name: text("name").notNull(),
    host: text("host").notNull(),
    pfad: text("pfad").notNull(),
    angelegtAm: integer("angelegt_am").notNull(),
    entferntAm: integer("entfernt_am"),
  },
  (t) => [
    primaryKey({ columns: [t.betreiberId, t.dienstId] }),
    foreignKey({
      columns: [t.betreiberId, t.quelleId],
      foreignColumns: [quellen.betreiberId, quellen.quelleId],
    }),
    index("dienste_quelle").on(t.betreiberId, t.quelleId),
  ],
);

/**
 * The newest check from outside of a service: state, reason as JSON `{ code, werte }`, since when,
 * when checked, and the end of the certificate last seen
 */
export const dienstPruefungen = sqliteTable(
  "dienst_pruefungen",
  {
    betreiberId: text("betreiber_id").notNull(),
    dienstId: text("dienst_id").notNull(),
    zustand: text("zustand", { enum: AUSSEN_ZUSTAENDE }).notNull(),
    grund: text("grund").notNull(),
    seit: integer("seit").notNull(),
    geprueftAm: integer("geprueft_am").notNull(),
    zertifikatBis: integer("zertifikat_bis"),
  },
  (t) => [
    primaryKey({ columns: [t.betreiberId, t.dienstId] }),
    foreignKey({
      columns: [t.betreiberId, t.dienstId],
      foreignColumns: [dienste.betreiberId, dienste.dienstId],
    }),
  ],
);

/**
 * The checks of a service in one UTC hour (`stunde`, its first millisecond): how many and how many
 * red; the availability adds them up. Kept 13 months (src/modules/aufbewahrung).
 */
export const dienstVerfuegbarkeit = sqliteTable(
  "dienst_verfuegbarkeit",
  {
    betreiberId: text("betreiber_id").notNull(),
    dienstId: text("dienst_id").notNull(),
    stunde: integer("stunde").notNull(),
    gemessen: integer("gemessen").notNull(),
    rot: integer("rot").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.betreiberId, t.dienstId, t.stunde] }),
    index("dienst_verfuegbarkeit_stunde").on(t.stunde),
    foreignKey({
      columns: [t.betreiberId, t.dienstId],
      foreignColumns: [dienste.betreiberId, dienste.dienstId],
    }),
  ],
);

/**
 * What is wrong now (packages/planung, befunde.ts), one row each while it lasts. `ziel` is
 * `dienst:<id>` or `quelle:<id>`; `gemeldet_am` is null until it has lasted long enough to count:
 * then it is shown and an event written, and another event when it ends.
 */
export const befunde = sqliteTable(
  "befunde",
  {
    betreiberId: text("betreiber_id").notNull(),
    ziel: text("ziel").notNull(),
    art: text("art", { enum: BEFUND_ARTEN }).notNull(),
    merkmal: text("merkmal").notNull(),
    schwere: text("schwere", { enum: SCHWEREN }).notNull(),
    text: text("text").notNull(),
    seit: integer("seit").notNull(),
    gemeldetAm: integer("gemeldet_am"),
  },
  (t) => [primaryKey({ columns: [t.betreiberId, t.ziel, t.art, t.merkmal] })],
);
