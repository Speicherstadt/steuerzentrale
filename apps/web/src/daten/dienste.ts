import type { AussenGrund, MonatsVerfuegbarkeit } from "@steuerzentrale/planung";
import { m } from "@steuerzentrale/ui";
import type { Dienst, OffenerBefund, Quelle, Uebersicht } from "./zentrale.ts";

/* What the pages say about a service, from the check outside and its server's report together */

export type Stufe = "gestoert" | "unbekannt" | "gesperrt" | "gut";

export const quelleVon = (u: Uebersicht, d: Dienst): Quelle | undefined =>
  u.quellen.find((q) => q.id === d.quelleId);

/** A report counts while its server still reports */
const appZustand = (d: Dienst, q: Quelle | undefined) =>
  d.meldung && q && !q.still ? d.meldung.zustand : undefined;

export const stufe = (d: Dienst, q: Quelle | undefined): Stufe => {
  if (d.meldung?.gesperrt) return "gesperrt";
  const app = appZustand(d, q);
  if (d.aussen?.zustand === "rot" || (app && app !== "laeuft")) return "gestoert";
  return d.aussen?.zustand === "gruen" ? "gut" : "unbekannt";
};

const GRUND: Record<AussenGrund["code"], (w: Record<string, string>) => string> = {
  erreichbar: () => m.dienst_erreichbar(),
  dns: (w) => m.grund_dns({ fehler: w.fehler ?? "" }),
  zertifikat: (w) => m.grund_zertifikat({ fehler: w.fehler ?? "" }),
  verbindung: (w) => m.dienst_verbindung({ fehler: w.fehler ?? "" }),
  health: (w) => m.grund_health({ status: w.status ?? "" }),
  keine_pruefung: () => m.grund_keine_pruefung(),
};

export const aussenText = (d: Dienst): string =>
  d.aussen ? GRUND[d.aussen.grund.code](d.aussen.grund.werte) : m.dienst_noch_nicht_geprueft();

/** The state in a few words, the app's own before what is seen from outside */
export const zustandText = (d: Dienst, q: Quelle | undefined): string => {
  if (d.meldung?.gesperrt) return m.dienst_gesperrt();
  const app = appZustand(d, q);
  if (app === "gestoppt") return m.app_gestoppt();
  if (app === "neustart") return m.app_neustart();
  if (app === "fehler") return m.app_fehler();
  return aussenText(d);
};

const RANG: Record<Stufe, number> = { gestoert: 0, unbekannt: 1, gesperrt: 2, gut: 2 };

/** What is down first, else by name as the Zentrale lists them */
export const geordnet = (u: Uebersicht): Dienst[] =>
  u.dienste
    .map((d, n) => ({ d, n, rang: RANG[stufe(d, quelleVon(u, d))] }))
    .sort((a, b) => a.rang - b.rang || a.n - b.n)
    .map(({ d }) => d);

export type Lage =
  | { art: "befunde"; n: number; fehler: boolean }
  | { art: "gestoert"; n: number }
  | { art: "ungeprueft"; n: number }
  | { art: "leer" }
  | { art: "gut" };

/**
 * What the overview says first: the findings; without one what is down (too short for a finding) or
 * not checked. Only services that were checked and run are good.
 */
export const lage = (u: Uebersicht): Lage => {
  if (u.befunde.length > 0)
    return {
      art: "befunde",
      n: u.befunde.length,
      fehler: u.befunde.some((b) => b.schwere === "fehler"),
    };
  const stufen = u.dienste.map((d) => stufe(d, quelleVon(u, d)));
  const zahl = (s: Stufe) => stufen.filter((x) => x === s).length;
  if (zahl("gestoert") > 0) return { art: "gestoert", n: zahl("gestoert") };
  if (zahl("unbekannt") > 0) return { art: "ungeprueft", n: zahl("unbekannt") };
  return { art: stufen.length > 0 ? "gut" : "leer" };
};

const SCHWERE = { fehler: 0, warn: 1, info: 2 };

/** Faults first, then what is open longest */
export const befundeGeordnet = (befunde: OffenerBefund[]): OffenerBefund[] =>
  [...befunde].sort((a, b) => SCHWERE[a.schwere] - SCHWERE[b.schwere] || a.seit - b.seit);

/** The availability in percent, cut and never rounded up to 100; undefined without a check */
export const prozentVon = (v: MonatsVerfuegbarkeit): number | undefined =>
  v.anteil === null ? undefined : Math.floor(v.anteil * 10_000) / 100;
