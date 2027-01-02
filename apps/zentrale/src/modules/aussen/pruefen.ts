import {
  aussenBewerten,
  aussenFortschreiben,
  type Probe,
  stundeVon,
} from "@steuerzentrale/planung";
import type { Db, SchreibDb } from "../../db/oeffnen.ts";
import { pruefungSetzen } from "../audit/index.ts";
import type { Planer } from "../aufbewahrung/index.ts";
import {
  type DienstZeile,
  diensteZuPruefen,
  dienstZeileLesen,
  pruefungLesen,
} from "../dienste/lesen.ts";
import type { Sonde } from "./sonde.ts";

/*
 * The check from outside every minute (docs/aussen.md): every service, at most `PARALLEL` at a
 * time; each result is kept as a measurement with its hour's count for the availability. What
 * follows from it is for modules/befunde. A run that is still going when the next is due makes that
 * one fall out: the minutes it missed count as not measured.
 */

export const AUSSEN_PRUEFUNG_MS = 60_000;
export const PARALLEL = 8;

/** Each step's time limit; a whole check takes at most their sum */
export const ZEITLIMIT_MS = { dns: 5_000, tls: 10_000, http: 10_000 };

export type AussenDeps = {
  db: Db;
  schreibDb: SchreibDb;
  sonde: Sonde;
  now: () => number;
  log: (zeile: string) => void;
};

/** Keeps one check's result */
export const ergebnisAnnehmen = (
  deps: Pick<AussenDeps, "db" | "schreibDb">,
  d: Pick<DienstZeile, "betreiberId" | "dienstId">,
  probe: Probe,
  jetzt: number,
): void => {
  const { betreiberId, dienstId } = d;
  const alt = pruefungLesen(deps.db, betreiberId, dienstId);
  const stand = aussenFortschreiben(alt?.stand ?? null, aussenBewerten(probe), jetzt);
  pruefungSetzen(
    deps.schreibDb,
    {
      betreiberId,
      dienstId,
      zustand: stand.zustand === "rot" ? "rot" : "gruen",
      grund: JSON.stringify(stand.grund),
      seit: stand.seit,
      geprueftAm: stand.geprueftAm,
      // none seen: not the last one's end, which may be that of an address the service had before
      zertifikatBis: probe.tls?.ok ? probe.tls.gueltigBis : null,
    },
    stundeVon(jetzt),
  );
};

const dienstPruefen = async (deps: AussenDeps, d: DienstZeile): Promise<void> => {
  const probe = await deps.sonde(d.host, d.pfad);
  // removed or changed while the check ran: its result says nothing any more
  const jetzt = dienstZeileLesen(deps.db, d.betreiberId, d.dienstId);
  if (jetzt?.host === d.host && jetzt.pfad === d.pfad) ergebnisAnnehmen(deps, d, probe, deps.now());
};

/** Checks every service once, `PARALLEL` at a time; returns how many */
export const aussenPruefen = async (deps: AussenDeps): Promise<number> => {
  const dienste = diensteZuPruefen(deps.db);
  // one iterator for all workers: each takes the next service nobody has yet
  const offen = dienste.values();
  const arbeiter = async () => {
    for (const d of offen)
      try {
        await dienstPruefen(deps, d);
      } catch (fehler) {
        deps.log(
          JSON.stringify({
            msg: "check from outside failed",
            dienstId: d.dienstId,
            fehler: String(fehler),
          }),
        );
      }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, dienste.length) }, arbeiter));
  return dienste.length;
};

/** Checks every minute from now on; a run still going makes the next fall out */
export const aussenSchleife = (deps: AussenDeps, planen: Planer): void => {
  let laeuft = false;
  planen(() => {
    if (laeuft) return;
    laeuft = true;
    aussenPruefen(deps)
      .catch((fehler) =>
        deps.log(JSON.stringify({ msg: "checks from outside failed", fehler: String(fehler) })),
      )
      .finally(() => {
        laeuft = false;
      });
  }, AUSSEN_PRUEFUNG_MS);
};
