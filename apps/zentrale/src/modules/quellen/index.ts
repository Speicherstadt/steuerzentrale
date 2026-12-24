import { randomUUID } from "node:crypto";
import { istStill } from "@steuerzentrale/planung";
import type { Db, SchreibDb } from "../../db/oeffnen.ts";
import { type Kontext, meldungSetzen, type Schreiber, schreiben } from "../audit/index.ts";
import { type DienstZeile, dienstZeilen, dienstZiel } from "../dienste/lesen.ts";
import { tokenAnlegen, tokenFinden } from "../geheim/index.ts";
import { type QuelleZeile, quellenZeilen, quelleZeileLesen } from "./lesen.ts";
import type { Meldung } from "./meldung.ts";

/*
 * Servers that report their instances (docs/meldung.md). Each has a token of its own, shown once
 * and stored as its hash. A report makes, renames and removes the services of its server and
 * nothing else: with its token a server can neither read anything nor touch the services entered by
 * hand or those of another server that still reports.
 */

const ZWECK = "quelle";

export const quelleAnlegen = (schreibDb: SchreibDb, kontext: Kontext, name: string) => {
  const quelleId = randomUUID();
  const { betreiberId, jetzt } = kontext;
  const token = schreiben(schreibDb, kontext, "quelle.anlegen", (s) => {
    s.einfuegen("quellen", { betreiberId, quelleId, name, angelegtAm: jetzt });
    return neuesToken(s, kontext, quelleId);
  });
  return { quelleId, token };
};

const neuesToken = (s: Schreiber, { betreiberId, jetzt }: Kontext, tokenId: string) =>
  tokenAnlegen(s, { betreiberId, tokenId, zweck: ZWECK, gueltigBis: null, jetzt });

/** A new token for a server; the old one is worthless at once */
export const tokenErneuern = (
  db: Db,
  schreibDb: SchreibDb,
  kontext: Kontext,
  quelleId: string,
): string | undefined => {
  if (!quelleZeileLesen(db, kontext.betreiberId, quelleId)) return undefined;
  return schreiben(schreibDb, kontext, "quelle.token", (s) => {
    s.loeschen("tokens", { tokenId: quelleId });
    return neuesToken(s, kontext, quelleId);
  });
};

/** Removes a server with its token and its services; false when there is none */
export const quelleEntfernen = (
  db: Db,
  schreibDb: SchreibDb,
  kontext: Kontext,
  quelleId: string,
): boolean => {
  if (!quelleZeileLesen(db, kontext.betreiberId, quelleId)) return false;
  const eigene = dienstZeilen(db, kontext.betreiberId).filter((d) => d.quelleId === quelleId);
  schreiben(schreibDb, kontext, "quelle.entfernen", (s) => {
    s.loeschen("tokens", { tokenId: quelleId });
    for (const d of eigene)
      s.aendern("dienste", { dienstId: d.dienstId }, { entferntAm: kontext.jetzt });
    s.aendern("quellen", { quelleId }, { entferntAm: kontext.jetzt });
  });
  return true;
};

/** The server a token belongs to */
export const quelleZumToken = (db: Db, token: string, jetzt: number): QuelleZeile | undefined => {
  const t = tokenFinden(db, token, ZWECK, jetzt);
  return t && quelleZeileLesen(db, t.betreiberId, t.tokenId);
};

/** Of the other servers, those that still report: their services are theirs */
const aktiveAndere = (db: Db, q: QuelleZeile, jetzt: number, laeuftSeit: number): Set<string> =>
  new Set(
    quellenZeilen(db, q.betreiberId)
      .filter(
        (z) =>
          z.quelleId !== q.quelleId &&
          z.gemeldetAm !== null &&
          !istStill(z.gemeldetAm, laeuftSeit, jetzt),
      )
      .map((z) => z.quelleId),
  );

/** Whether a service is this server's to report; one entered by hand never is */
const gehoert = (d: DienstZeile, q: QuelleZeile, aktiv: ReadonlySet<string>): boolean =>
  d.quelleId !== null && (d.quelleId === q.quelleId || !aktiv.has(d.quelleId));

/**
 * The service an instance belongs to: this server's or one whose server fell silent (it moved); of
 * several the oldest, it has the history
 */
const dienstFuer = (
  bestand: readonly DienstZeile[],
  q: QuelleZeile,
  aktiv: ReadonlySet<string>,
  host: string,
): DienstZeile | undefined => {
  const [aeltester] = bestand
    .filter((d) => d.host === host && gehoert(d, q, aktiv))
    .sort((a, b) => a.angelegtAm - b.angelegtAm);
  return aeltester;
};

type Abgleich = {
  neu: Meldung["instanzen"];
  geaendert: { dienstId: string; name: string; pfad: string }[];
  weg: DienstZeile[];
  /** The same service a second time, from when two servers reported it */
  doppelt: DienstZeile[];
};

const abgleichen = (
  db: Db,
  q: QuelleZeile,
  m: Meldung,
  jetzt: number,
  laeuftSeit: number,
): Abgleich => {
  const bestand = dienstZeilen(db, q.betreiberId);
  const aktiv = aktiveAndere(db, q, jetzt, laeuftSeit);
  const paare = m.instanzen.map((i) => ({ i, d: dienstFuer(bestand, q, aktiv, i.adresse) }));
  const gemeldet = new Set(paare.map(({ d }) => d?.dienstId));
  const hosts = new Set(m.instanzen.map((i) => i.adresse));
  const uebrig = bestand.filter((d) => !gemeldet.has(d.dienstId));
  return {
    neu: paare.filter(({ d }) => !d).map(({ i }) => i),
    geaendert: paare.flatMap(({ i, d }) =>
      d && (d.quelleId !== q.quelleId || d.name !== i.name || d.pfad !== i.pfad)
        ? [{ dienstId: d.dienstId, name: i.name, pfad: i.pfad }]
        : [],
    ),
    weg: uebrig.filter((d) => d.quelleId === q.quelleId && !hosts.has(d.host)),
    doppelt: uebrig.filter((d) => hosts.has(d.host) && gehoert(d, q, aktiv)),
  };
};

/** Takes a report: the services follow it, then it is kept as the server's newest */
export const meldungAnnehmen = (
  db: Db,
  schreibDb: SchreibDb,
  q: QuelleZeile,
  m: Meldung,
  jetzt: number,
  laeuftSeit = 0,
): void => {
  const { betreiberId, quelleId } = q;
  const { neu, geaendert, weg, doppelt } = abgleichen(db, q, m, jetzt, laeuftSeit);
  if (neu.length + geaendert.length + weg.length + doppelt.length > 0) {
    const kontext = { betreiberId, akteur: `quelle:${quelleId}`, jetzt, grund: "Meldung" };
    schreiben(schreibDb, kontext, "dienst.abgleich", (s) => {
      for (const i of neu)
        s.einfuegen("dienste", {
          betreiberId,
          dienstId: randomUUID(),
          quelleId,
          name: i.name,
          host: i.adresse,
          pfad: i.pfad,
          angelegtAm: jetzt,
        });
      for (const { dienstId, ...werte } of geaendert)
        s.aendern("dienste", { dienstId }, { ...werte, quelleId });
      for (const d of [...weg, ...doppelt])
        s.aendern("dienste", { dienstId: d.dienstId }, { entferntAm: jetzt });
      for (const d of weg)
        s.einfuegen("ereignisse", {
          betreiberId,
          ereignisId: randomUUID(),
          zeitpunkt: jetzt,
          art: "dienst_entfernt",
          schwere: "info",
          ziel: dienstZiel(d.dienstId),
          text: `${d.name}: vom Server ${q.name} nicht mehr gemeldet`,
        });
    });
  }
  meldungSetzen(schreibDb, { betreiberId, quelleId }, JSON.stringify(m), jetzt);
};
