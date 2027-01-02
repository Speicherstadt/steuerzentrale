import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Schwere } from "@steuerzentrale/planung";
import type { SchreibDb } from "../db/oeffnen.ts";
import { testDatenbank } from "../db/test-db.ts";
import { schreiben } from "../modules/audit/index.ts";
import type { Browser } from "./browser.ts";

/*
 * For the tests of reading operations: events written straight through `schreiben`, and reading a list page by page over HTTP as the interface does.
 */

const kontext = (betreiberId: string, jetzt: number) => ({
  betreiberId,
  akteur: "test",
  jetzt,
  grund: "Test",
});

export const ereignisEinfuegen = (
  schreibDb: SchreibDb,
  betreiberId: string,
  teil: { zeitpunkt: number; schwere?: Schwere; art?: string; ziel?: string; text?: string },
) =>
  schreiben(schreibDb, kontext(betreiberId, teil.zeitpunkt), "test.ereignis", (w) =>
    w.einfuegen("ereignisse", {
      betreiberId,
      ereignisId: randomUUID(),
      zeitpunkt: teil.zeitpunkt,
      art: teil.art ?? "test",
      schwere: teil.schwere ?? "info",
      ziel: teil.ziel ?? "dienst:d1",
      text: teil.text ?? "Test",
    }),
  );

/** A fresh database with the operators b1 and b2 */
export const zweiBetreiber = () => {
  const offen = testDatenbank();
  for (const betreiberId of ["b1", "b2"])
    schreiben(offen.schreibDb, kontext(betreiberId, 1), "test", (w) =>
      w.einfuegen("betreiber", { betreiberId, name: betreiberId, angelegtAm: 1 }),
    );
  return offen;
};

export const quelleEinfuegen = (schreibDb: SchreibDb, betreiberId: string, quelleId: string) =>
  schreiben(schreibDb, kontext(betreiberId, 1), "test", (w) =>
    w.einfuegen("quellen", { betreiberId, quelleId, name: `Server ${quelleId}`, angelegtAm: 1 }),
  );

export const dienstEinfuegen = (
  schreibDb: SchreibDb,
  betreiberId: string,
  dienstId: string,
  teil: { name?: string; quelleId?: string; angelegtAm?: number } = {},
) =>
  schreiben(schreibDb, kontext(betreiberId, teil.angelegtAm ?? 1), "test", (w) =>
    w.einfuegen("dienste", {
      betreiberId,
      dienstId,
      quelleId: teil.quelleId ?? null,
      name: teil.name ?? `Dienst ${dienstId}`,
      host: `${dienstId}.example.org`,
      pfad: "/health",
      angelegtAm: teil.angelegtAm ?? 1,
    }),
  );

type Liste = { eintraege: Record<string, unknown>[]; weiter: string | null };

/**
 * Reads a list page by page; `zwischen` runs after each page, before the next is asked for (new
 * rows arriving meanwhile); returns every entry in the order read
 */
export const alleSeiten = async (
  person: Pick<Browser, "json">,
  pfad: string,
  anzahl: number,
  zwischen: (seite: number) => void = () => {},
) => {
  const gelesen: Record<string, unknown>[] = [];
  let weiter: string | null = null;
  for (let seite = 0; seite < 100; seite += 1) {
    const trenner = pfad.includes("?") ? "&" : "?";
    const ab = weiter ? `&weiter=${encodeURIComponent(weiter)}` : "";
    const { status, daten } = await person.json(`${pfad}${trenner}anzahl=${anzahl}${ab}`);
    if (status !== 200) throw new Error(`${pfad}: ${status}`);
    const liste = daten as Liste;
    gelesen.push(...liste.eintraege);
    zwischen(seite);
    weiter = liste.weiter;
    if (!weiter) return gelesen;
  }
  throw new Error(`${pfad}: no end`);
};

/** The database file and its write-ahead log, as bytes an attacker with the disk would read */
export const dateiInhalt = (pfad: string): string =>
  [pfad, `${pfad}-wal`]
    .map((datei) => {
      try {
        return readFileSync(datei).toString("latin1");
      } catch {
        return "";
      }
    })
    .join("");
