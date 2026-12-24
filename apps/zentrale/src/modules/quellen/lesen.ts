import { istStill, type ServerPruefung } from "@steuerzentrale/planung";
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
import { quellen } from "../../db/schema.ts";
import { gespeicherteMeldung } from "./meldung.ts";

export type QuelleZeile = typeof quellen.$inferSelect;

/** A reporting server as the API shows it */
export type Quelle = {
  id: string;
  name: string;
  angelegtAm: number;
  /** The newest report, null before the first */
  gemeldetAm: number | null;
  still: boolean;
  pruefungen: ServerPruefung[];
};

/** The event target of a reporting server */
export const quelleZiel = (quelleId: string) => `quelle:${quelleId}`;

/** The reporting servers not removed, of one operator or of all */
export const quellenZeilen = (db: Db, betreiberId?: string): QuelleZeile[] =>
  db
    .select()
    .from(quellen)
    .where(
      and(
        isNull(quellen.entferntAm),
        betreiberId === undefined ? undefined : eq(quellen.betreiberId, betreiberId),
      ),
    )
    .all()
    .sort((a, b) => a.name.localeCompare(b.name, "de"));

export const quelleZeileLesen = (
  db: Db,
  betreiberId: string,
  quelleId: string,
): QuelleZeile | undefined => quellenZeilen(db, betreiberId).find((q) => q.quelleId === quelleId);

/** `laeuftSeit`: when the Zentrale started; what it missed while away is no silence */
export const alsQuelle = (z: QuelleZeile, laeuftSeit: number, jetzt: number): Quelle => ({
  id: z.quelleId,
  name: z.name,
  angelegtAm: z.angelegtAm,
  gemeldetAm: z.gemeldetAm,
  still: istStill(z.gemeldetAm, laeuftSeit, jetzt),
  pruefungen: gespeicherteMeldung(z.meldung)?.pruefungen ?? [],
});
