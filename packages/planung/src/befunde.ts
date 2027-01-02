import { type AussenGrund, type AussenStand, aussenJetzt } from "./aussen.ts";
import type { InstanzMeldung, ServerPruefung } from "./meldung.ts";
import type { Schwere } from "./ruhezeit.ts";

/*
 * What needs a person (docs/uebersicht.md): findings, worked out anew from the newest check from
 * outside and the newest report of the server. What cannot be judged now (no check, no report) is
 * `offen`: a finding of that kind stays as it is, it neither begins nor ends.
 */

export const BEFUND_ARTEN = ["stoerung", "zertifikat", "sicherung", "still", "pruefung"] as const;
export type BefundArt = (typeof BEFUND_ARTEN)[number];

/** `merkmal` tells several findings of one kind apart (the name of a server's check), else empty */
export type Befund = { art: BefundArt; merkmal: string; schwere: Schwere; text: string };

export type Urteil = { befunde: Befund[]; offen: BefundArt[] };

const MINUTE = 60_000;
const STUNDE = 60 * MINUTE;
const TAG = 24 * STUNDE;

/** Servers report every five minutes; three missed reports are no accident */
export const STILL_NACH_MS = 15 * MINUTE;
/** Backups run daily; half a day of grace */
export const SICHERUNG_FRIST_MS = 36 * STUNDE;
/** Caddy renews 30 days before the end; two weeks before it has failed for a while */
export const ZERTIFIKAT_FRIST_MS = 14 * TAG;

/**
 * How long a finding must last before it counts: a restart or a lost packet is none, and a report
 * comes only every five minutes
 */
export const WARTEN_MS: Record<BefundArt, number> = {
  stoerung: 6 * MINUTE,
  pruefung: 6 * MINUTE,
  zertifikat: 0,
  sicherung: 0,
  still: 0,
};

const APP_TEXT = {
  gestoppt: "App ist gestoppt",
  neustart: "App startet ständig neu",
  fehler: "App läuft nicht",
} as const;

export const aussenText = (g: AussenGrund): string => {
  switch (g.code) {
    case "erreichbar":
      return "erreichbar";
    case "dns":
      return `DNS: ${g.werte.fehler ?? ""}`;
    case "zertifikat":
      return `Zertifikat: ${g.werte.fehler ?? ""}`;
    case "verbindung":
      return `Verbindung: ${g.werte.fehler ?? ""}`;
    case "health":
      return `Antwort HTTP ${g.werte.status ?? ""}`;
    case "keine_pruefung":
      return "keine Prüfung seit 3 Min.";
  }
};

export type DienstLage = {
  name: string;
  angelegtAm: number;
  /** The newest check from outside, null before the first */
  aussen: AussenStand | null;
  /** The end of the certificate the last check saw, null when it saw none */
  zertifikatBis: number | null;
  /** What its server last reported; null for a service entered by hand */
  meldung: InstanzMeldung | null;
  /** Whether its report is old */
  still: boolean;
  /** The report is old only because the Zentrale itself was away: what it named may still be so */
  pause?: boolean;
};

const stoerung = (d: DienstLage, jetzt: number): Befund | "offen" | null => {
  if (d.meldung?.gesperrt) return null;
  const aussen = d.aussen ? aussenJetzt(d.aussen, jetzt) : null;
  const app = d.meldung && !d.still ? d.meldung.zustand : null;
  const gruende = [
    ...(app && app !== "laeuft" ? [APP_TEXT[app]] : []),
    ...(aussen?.zustand === "rot"
      ? [`von außen nicht erreichbar (${aussenText(aussen.grund)})`]
      : []),
  ];
  if (gruende.length > 0)
    return {
      art: "stoerung",
      merkmal: "",
      schwere: "fehler",
      text: `${d.name}: ${gruende.join(", ")}`,
    };
  const vielleichtNoch = d.pause && d.meldung && d.meldung.zustand !== "laeuft";
  return aussen?.zustand === "gruen" && !vielleichtNoch ? null : "offen";
};

const zertifikat = (d: DienstLage, jetzt: number): Befund | "offen" | null => {
  if (d.zertifikatBis === null) return "offen";
  const rest = d.zertifikatBis - jetzt;
  if (rest >= ZERTIFIKAT_FRIST_MS) return null;
  const tage = Math.max(0, Math.floor(rest / TAG));
  const text = `${d.name}: Zertifikat läuft in ${tage} ${tage === 1 ? "Tag" : "Tagen"} ab`;
  return { art: "zertifikat", merkmal: "", schwere: "warn", text };
};

const sicherung = (d: DienstLage, jetzt: number): Befund | "offen" | null => {
  if (!d.meldung) return null;
  if (d.still) return "offen";
  const { sicherungAm } = d.meldung;
  // an app that does not answer cannot name its last backup: that is the fault, not this
  if (sicherungAm === null && d.meldung.zustand !== "laeuft") return "offen";
  const alter = jetzt - (sicherungAm ?? d.angelegtAm);
  if (alter <= SICHERUNG_FRIST_MS) return null;
  const text =
    sicherungAm === null
      ? `${d.name}: noch kein Backup`
      : `${d.name}: letztes Backup vor ${Math.floor(alter / STUNDE)} Stunden`;
  return { art: "sicherung", merkmal: "", schwere: "warn", text };
};

/** The findings about one service */
export const dienstUrteil = (d: DienstLage, jetzt: number): Urteil => {
  const urteil: Urteil = { befunde: [], offen: [] };
  for (const [art, pruefen] of [
    ["stoerung", stoerung],
    ["zertifikat", zertifikat],
    ["sicherung", sicherung],
  ] as const) {
    const ergebnis = pruefen(d, jetzt);
    if (ergebnis === "offen") urteil.offen.push(art);
    else if (ergebnis) urteil.befunde.push(ergebnis);
  }
  return urteil;
};

export type QuellenLage = {
  name: string;
  /** The last report, null before the first */
  gemeldetAm: number | null;
  still: boolean;
  /** The report is old, but the Zentrale itself was away: silent or not cannot be told yet */
  veraltet?: boolean;
  pruefungen: readonly ServerPruefung[];
};

/** The findings about one server that reports */
export const quellenUrteil = (q: QuellenLage): Urteil => {
  // before the first report the server is still being set up
  if (q.gemeldetAm === null) return { befunde: [], offen: [] };
  if (q.still)
    return {
      befunde: [
        {
          art: "still",
          merkmal: "",
          schwere: "fehler",
          text: `${q.name}: keine Meldung mehr vom Server`,
        },
      ],
      offen: ["pruefung"],
    };
  if (q.veraltet) return { befunde: [], offen: ["still", "pruefung"] };
  return {
    befunde: q.pruefungen
      .filter((p) => !p.ok)
      .map((p) => ({
        art: "pruefung",
        merkmal: p.name,
        schwere: "warn",
        text: `${q.name}: ${p.name}: ${p.text}`,
      })),
    offen: [],
  };
};

/** Whether a server that reported before is silent; `laeuftSeit`: the Zentrale itself was away before */
export const istStill = (gemeldetAm: number | null, laeuftSeit: number, jetzt: number): boolean =>
  gemeldetAm !== null && jetzt - Math.max(gemeldetAm, laeuftSeit) >= STILL_NACH_MS;
