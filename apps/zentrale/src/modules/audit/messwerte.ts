import { and, eq, sql } from "drizzle-orm";
import type { SchreibDb } from "../../db/oeffnen.ts";
import { befunde, dienstPruefungen, dienstVerfuegbarkeit, quellen } from "../../db/schema.ts";

/*
 * Measurements, the one write past the audit log besides the retention's own (docs/plan.md,
 * "Audit-Log"): a server's report every five minutes, the check from outside every minute with its
 * hourly count, and the findings worked out from both. They are readings, not actions of anyone,
 * and an audit entry for each would bury the entries that matter; what follows from them, a service
 * made or removed and the events, goes through `schreiben`. Only the tables and columns written here.
 */

/** Keeps the newest report of a server: only the columns `meldung` and `gemeldet_am` of `quellen` */
export const meldungSetzen = (
  schreibDb: SchreibDb,
  q: { betreiberId: string; quelleId: string },
  meldung: string,
  jetzt: number,
): void => {
  schreibDb.verbindung
    .update(quellen)
    .set({ meldung, gemeldetAm: jetzt })
    .where(and(eq(quellen.betreiberId, q.betreiberId), eq(quellen.quelleId, q.quelleId)))
    .run();
};

export type PruefungZeile = typeof dienstPruefungen.$inferInsert;

/**
 * Keeps a service's newest check from outside and counts it, red or not, into the slice of its UTC
 * hour (`stunde`), in one transaction
 */
export const pruefungSetzen = (schreibDb: SchreibDb, z: PruefungZeile, stunde: number): void => {
  const rot = z.zustand === "rot" ? 1 : 0;
  const { betreiberId, dienstId, ...werte } = z;
  schreibDb.verbindung.transaction((tx) => {
    tx.insert(dienstPruefungen)
      .values(z)
      .onConflictDoUpdate({
        target: [dienstPruefungen.betreiberId, dienstPruefungen.dienstId],
        set: werte,
      })
      .run();
    tx.insert(dienstVerfuegbarkeit)
      .values({ betreiberId, dienstId, stunde, gemessen: 1, rot })
      .onConflictDoUpdate({
        target: [
          dienstVerfuegbarkeit.betreiberId,
          dienstVerfuegbarkeit.dienstId,
          dienstVerfuegbarkeit.stunde,
        ],
        set: {
          gemessen: sql`${dienstVerfuegbarkeit.gemessen} + 1`,
          rot: sql`${dienstVerfuegbarkeit.rot} + ${rot}`,
        },
      })
      .run();
  });
};

export type BefundZeile = typeof befunde.$inferSelect;

/** Keeps a finding, new or changed */
export const befundSetzen = (schreibDb: SchreibDb, z: BefundZeile): void => {
  const { schwere, text, gemeldetAm } = z;
  schreibDb.verbindung
    .insert(befunde)
    .values(z)
    .onConflictDoUpdate({
      target: [befunde.betreiberId, befunde.ziel, befunde.art, befunde.merkmal],
      set: { schwere, text, gemeldetAm },
    })
    .run();
};

/** Forgets a finding that ended */
export const befundLoeschen = (schreibDb: SchreibDb, z: BefundZeile): void => {
  schreibDb.verbindung
    .delete(befunde)
    .where(
      and(
        eq(befunde.betreiberId, z.betreiberId),
        eq(befunde.ziel, z.ziel),
        eq(befunde.art, z.art),
        eq(befunde.merkmal, z.merkmal),
      ),
    )
    .run();
};
