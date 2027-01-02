import { randomUUID } from "node:crypto";
import {
  type Befund,
  dienstUrteil,
  istStill,
  quellenUrteil,
  type Urteil,
  WARTEN_MS,
} from "@steuerzentrale/planung";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import type { Db, SchreibDb } from "../../db/oeffnen.ts";
import { befunde } from "../../db/schema.ts";
import { type BefundZeile, befundLoeschen, befundSetzen, schreiben } from "../audit/index.ts";
import type { Planer } from "../aufbewahrung/index.ts";
import { diensteZuPruefen, dienstZiel, instanzMeldung, pruefungLesen } from "../dienste/lesen.ts";
import { type QuelleZeile, quellenZeilen, quelleZiel } from "../quellen/lesen.ts";
import { gespeicherteMeldung } from "../quellen/meldung.ts";

/*
 * What is wrong now (docs/uebersicht.md): every 30 seconds the findings of every service and
 * reporting server are worked out anew (packages/planung, befunde.ts) and compared with those kept.
 * One that has lasted long enough writes the event `<art>`, its end `<art>_behoben`; the
 * notifications follow the events. One that ends before it counted leaves no trace.
 */

export const BEFUNDE_MS = 30_000;

export type BefundDeps = {
  db: Db;
  schreibDb: SchreibDb;
  now: () => number;
  /** When the Zentrale started: reports it missed while away are no silence */
  laeuftSeit: number;
  log: (zeile: string) => void;
};

type Lage = Urteil & { betreiberId: string; ziel: string };

/** The findings about everything there is, of every operator */
const lagen = ({ db, laeuftSeit }: BefundDeps, jetzt: number): Lage[] => {
  const quellen = quellenZeilen(db);
  const zu = (betreiberId: string, quelleId: string | null): QuelleZeile | undefined =>
    quellen.find((q) => q.betreiberId === betreiberId && q.quelleId === quelleId);
  const still = (q: QuelleZeile | undefined) =>
    q !== undefined && istStill(q.gemeldetAm, laeuftSeit, jetzt);
  const veraltet = (q: QuelleZeile | undefined) =>
    q !== undefined && istStill(q.gemeldetAm, 0, jetzt);
  return [
    ...quellen.map((q) => ({
      betreiberId: q.betreiberId,
      ziel: quelleZiel(q.quelleId),
      ...quellenUrteil({
        name: q.name,
        gemeldetAm: q.gemeldetAm,
        still: still(q),
        veraltet: veraltet(q),
        pruefungen: gespeicherteMeldung(q.meldung)?.pruefungen ?? [],
      }),
    })),
    ...diensteZuPruefen(db).map((d) => {
      const q = zu(d.betreiberId, d.quelleId);
      const pruefung = pruefungLesen(db, d.betreiberId, d.dienstId);
      const lage = {
        name: d.name,
        angelegtAm: d.angelegtAm,
        aussen: pruefung?.stand ?? null,
        zertifikatBis: pruefung?.zertifikatBis ?? null,
        meldung: instanzMeldung(q, d),
        still: veraltet(q),
        pause: veraltet(q) && !still(q),
      };
      return {
        betreiberId: d.betreiberId,
        ziel: dienstZiel(d.dienstId),
        ...dienstUrteil(lage, jetzt),
      };
    }),
  ];
};

const ereignis = (deps: BefundDeps, z: BefundZeile, behoben: boolean, jetzt: number) => {
  const { betreiberId, ziel, art } = z;
  const kontext = { betreiberId, akteur: "system", jetzt, grund: behoben ? "behoben" : "Befund" };
  schreiben(deps.schreibDb, kontext, "ereignis.befund", (s) =>
    s.einfuegen("ereignisse", {
      betreiberId,
      ereignisId: randomUUID(),
      zeitpunkt: jetzt,
      art: behoben ? `${art}_behoben` : art,
      schwere: behoben ? "info" : z.schwere,
      ziel,
      text: z.text,
    }),
  );
};

const schluessel = (z: Pick<BefundZeile, "betreiberId" | "ziel" | "art" | "merkmal">) =>
  JSON.stringify([z.betreiberId, z.ziel, z.art, z.merkmal]);

const fortschreiben = (
  deps: BefundDeps,
  alt: BefundZeile | undefined,
  l: Lage,
  b: Befund,
  jetzt: number,
) => {
  const seit = alt?.seit ?? jetzt;
  const zaehlt = jetzt - seit >= WARTEN_MS[b.art];
  const { betreiberId, ziel } = l;
  const neu: BefundZeile = {
    betreiberId,
    ziel,
    ...b,
    seit,
    gemeldetAm: alt?.gemeldetAm ?? (zaehlt ? jetzt : null),
  };
  // the event first: a crash between the two reports a finding twice rather than never
  if (zaehlt && !alt?.gemeldetAm) ereignis(deps, neu, false, jetzt);
  if (!alt || alt.text !== neu.text || alt.gemeldetAm !== neu.gemeldetAm)
    befundSetzen(deps.schreibDb, neu);
};

/** One run: begins, keeps and ends findings */
export const befundeFortschreiben = (deps: BefundDeps): void => {
  const jetzt = deps.now();
  const bisher = new Map(
    deps.db
      .select()
      .from(befunde)
      .all()
      .map((z) => [schluessel(z), z]),
  );
  const ziele = new Map<string, Lage>();
  for (const l of lagen(deps, jetzt)) {
    ziele.set(`${l.betreiberId}/${l.ziel}`, l);
    for (const b of l.befunde) {
      const k = schluessel({ ...l, ...b });
      fortschreiben(deps, bisher.get(k), l, b, jetzt);
      bisher.delete(k);
    }
  }
  for (const z of bisher.values()) {
    const lage = ziele.get(`${z.betreiberId}/${z.ziel}`);
    if (lage?.offen.includes(z.art)) continue;
    // what was removed has no finding any more, and nothing was fixed
    if (lage && z.gemeldetAm !== null) ereignis(deps, z, true, jetzt);
    befundLoeschen(deps.schreibDb, z);
  }
};

export const befundeSchleife = (deps: BefundDeps, planen: Planer): void =>
  planen(() => {
    try {
      befundeFortschreiben(deps);
    } catch (fehler) {
      deps.log(JSON.stringify({ msg: "findings failed", fehler: String(fehler) }));
    }
  }, BEFUNDE_MS);

const RANG = { fehler: 0, warn: 1, info: 2 } as const;

/** An open finding as the API shows it; `ziel` is `dienst:<id>` or `quelle:<id>` */
export type OffenerBefund = Pick<
  BefundZeile,
  "ziel" | "art" | "merkmal" | "schwere" | "text" | "seit"
>;

/** The operator's findings that count, the worst first, then the newest */
export const befundeLesen = (db: Db, betreiberId: string): OffenerBefund[] =>
  db
    .select({
      ziel: befunde.ziel,
      art: befunde.art,
      merkmal: befunde.merkmal,
      schwere: befunde.schwere,
      text: befunde.text,
      seit: befunde.seit,
    })
    .from(befunde)
    .where(and(eq(befunde.betreiberId, betreiberId), isNotNull(befunde.gemeldetAm)))
    .orderBy(desc(befunde.seit))
    .all()
    .sort((a, b) => RANG[a.schwere] - RANG[b.schwere]);
