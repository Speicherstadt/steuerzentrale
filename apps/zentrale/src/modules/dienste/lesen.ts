import {
  type AussenStand,
  aussenJetzt,
  type InstanzMeldung,
  letzteMonate,
  type MonatsVerfuegbarkeit,
  monatsGrenzen,
  type TagesVerfuegbarkeit,
  verfuegbarkeitImMonat,
  verfuegbarkeitProTag,
} from "@steuerzentrale/planung";
import { and, eq, gte, isNull } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
import { dienste, dienstPruefungen, dienstVerfuegbarkeit } from "../../db/schema.ts";
import { type QuelleZeile, quellenZeilen } from "../quellen/lesen.ts";
import { gespeicherteMeldung } from "../quellen/meldung.ts";

/*
 * Reading services, always within one operator: the service, its newest check from outside, what
 * its server last reported and its availability. A removed service is not read.
 */

export type DienstZeile = typeof dienste.$inferSelect;

export type Dienst = {
  id: string;
  name: string;
  /** `https://<host>` */
  adresse: string;
  pfad: string;
  angelegtAm: number;
  /** The server that reports it, null for one entered by hand */
  quelleId: string | null;
  /** The state from outside now, null before the first check */
  aussen: AussenStand | null;
  zertifikatBis: number | null;
  meldung: InstanzMeldung | null;
  /** The current month up to now */
  verfuegbarkeit: MonatsVerfuegbarkeit;
};

/** The event target of a service */
export const dienstZiel = (dienstId: string) => `dienst:${dienstId}`;

export type Pruefung = { stand: AussenStand; zertifikatBis: number | null };

const alsPruefung = (z: typeof dienstPruefungen.$inferSelect): Pruefung => ({
  stand: {
    zustand: z.zustand,
    grund: JSON.parse(z.grund) as AussenStand["grund"],
    seit: z.seit,
    geprueftAm: z.geprueftAm,
  },
  zertifikatBis: z.zertifikatBis,
});

/** The newest check from outside as stored, null before the first */
export const pruefungLesen = (db: Db, betreiberId: string, dienstId: string): Pruefung | null => {
  const z = db
    .select()
    .from(dienstPruefungen)
    .where(
      and(eq(dienstPruefungen.betreiberId, betreiberId), eq(dienstPruefungen.dienstId, dienstId)),
    )
    .get();
  return z ? alsPruefung(z) : null;
};

/** What a server's newest report says about one of its services */
export const instanzMeldung = (
  q: QuelleZeile | undefined,
  d: DienstZeile,
): InstanzMeldung | null => {
  const i = gespeicherteMeldung(q?.meldung ?? null)?.instanzen.find((i) => i.adresse === d.host);
  if (!i) return null;
  const { zustand, version, sicherungAm, speicherBytes, gesperrt } = i;
  return { zustand, version, sicherungAm, speicherBytes, gesperrt };
};

/** The hourly counts of a service from `von` on */
const scheibenLesen = (db: Db, betreiberId: string, dienstId: string, von: number) =>
  db
    .select({
      stunde: dienstVerfuegbarkeit.stunde,
      gemessen: dienstVerfuegbarkeit.gemessen,
      rot: dienstVerfuegbarkeit.rot,
    })
    .from(dienstVerfuegbarkeit)
    .where(
      and(
        eq(dienstVerfuegbarkeit.betreiberId, betreiberId),
        eq(dienstVerfuegbarkeit.dienstId, dienstId),
        gte(dienstVerfuegbarkeit.stunde, von),
      ),
    )
    .all();

/** How many months and days a service's page shows; the counts are kept 13 months */
export const MONATE = 13;
export const TAGE = 90;

/** The availability of the last months, newest first, and of the last days, oldest first */
export const verfuegbarkeitLesen = (
  db: Db,
  betreiberId: string,
  dienstId: string,
  jetzt: number,
): { monate: MonatsVerfuegbarkeit[]; tage: TagesVerfuegbarkeit[] } => {
  const monate = letzteMonate(jetzt, MONATE);
  const aeltester = monate.at(-1);
  const scheiben = scheibenLesen(
    db,
    betreiberId,
    dienstId,
    aeltester ? monatsGrenzen(aeltester).von : jetzt,
  );
  return {
    monate: monate.map((m) => verfuegbarkeitImMonat(scheiben, m, jetzt)),
    tage: verfuegbarkeitProTag(scheiben, TAGE, jetzt),
  };
};

const diesenMonat = (db: Db, z: DienstZeile, jetzt: number): MonatsVerfuegbarkeit => {
  const [monat] = letzteMonate(jetzt, 1);
  if (!monat) throw new Error("no month");
  const scheiben = scheibenLesen(db, z.betreiberId, z.dienstId, monatsGrenzen(monat).von);
  return verfuegbarkeitImMonat(scheiben, monat, jetzt);
};

/** The operator's services not removed, by name */
export const dienstZeilen = (db: Db, betreiberId: string): DienstZeile[] =>
  db
    .select()
    .from(dienste)
    .where(and(eq(dienste.betreiberId, betreiberId), isNull(dienste.entferntAm)))
    .all()
    .sort((a, b) => a.name.localeCompare(b.name, "de"));

/** Every service to check now, of every operator */
export const diensteZuPruefen = (db: Db): DienstZeile[] =>
  db.select().from(dienste).where(isNull(dienste.entferntAm)).all();

/** The row of a service not removed, within its operator */
export const dienstZeileLesen = (
  db: Db,
  betreiberId: string,
  dienstId: string,
): DienstZeile | undefined =>
  db
    .select()
    .from(dienste)
    .where(
      and(
        eq(dienste.betreiberId, betreiberId),
        eq(dienste.dienstId, dienstId),
        isNull(dienste.entferntAm),
      ),
    )
    .get();

export const diensteListe = (db: Db, betreiberId: string, jetzt: number): Dienst[] => {
  const quellen = new Map(quellenZeilen(db, betreiberId).map((q) => [q.quelleId, q]));
  return dienstZeilen(db, betreiberId).map((z) => {
    const pruefung = pruefungLesen(db, betreiberId, z.dienstId);
    return {
      id: z.dienstId,
      name: z.name,
      adresse: `https://${z.host}`,
      pfad: z.pfad,
      angelegtAm: z.angelegtAm,
      quelleId: z.quelleId,
      aussen: pruefung && aussenJetzt(pruefung.stand, jetzt),
      zertifikatBis: pruefung?.zertifikatBis ?? null,
      meldung: z.quelleId === null ? null : instanzMeldung(quellen.get(z.quelleId), z),
      verfuegbarkeit: diesenMonat(db, z, jetzt),
    };
  });
};
