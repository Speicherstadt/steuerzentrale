import type {
  AussenStand,
  InstanzMeldung,
  MonatsVerfuegbarkeit,
  ServerPruefung,
} from "@steuerzentrale/planung";
import { type Antwort, api } from "../anmeldung/api.ts";

/*
 * Everything the pages read and write, as the Zentrale's API answers (apps/zentrale, src/routes).
 * The demo and the component tests put in another source with the same answers (src/demo).
 */

export type Rolle = "inhaber" | "mitglied";
export type Schwere = "fehler" | "warn" | "info";

export type Ich = {
  name: string;
  email: string;
  rolle: Rolle;
  faktor: "passkey" | "totp";
  betreiber: { betreiberId: string; name: string };
};

export type Mitglied = {
  nutzerId: string;
  name: string;
  email: string;
  rolle: Rolle;
  angelegtAm: number;
};

/** An open finding: what needs someone; `ziel` is `dienst:<id>` or `quelle:<id>` */
export type OffenerBefund = {
  ziel: string;
  art: string;
  merkmal: string;
  schwere: Schwere;
  text: string;
  seit: number;
};

export type Dienst = {
  id: string;
  name: string;
  /** `https://<host>` */
  adresse: string;
  pfad: string;
  angelegtAm: number;
  /** The server that reports it, null for one entered by hand */
  quelleId: string | null;
  aussen: AussenStand | null;
  zertifikatBis: number | null;
  meldung: InstanzMeldung | null;
  verfuegbarkeit: MonatsVerfuegbarkeit;
};

/** A server that reports */
export type Quelle = {
  id: string;
  name: string;
  angelegtAm: number;
  gemeldetAm: number | null;
  still: boolean;
  pruefungen: ServerPruefung[];
};

export type Uebersicht = { befunde: OffenerBefund[]; dienste: Dienst[]; quellen: Quelle[] };

export type DienstAngaben = { name: string; adresse: string; pfad: string };

/** A list comes page by page: `weiter` is the cursor for the next, null on the last */
export type Seite<T> = { eintraege: T[]; weiter: string | null };

export type ZielVerweis = { art: "dienst" | "quelle"; id: string; name: string };

export type Ereignis = {
  ereignisId: string;
  zeitpunkt: number;
  art: string;
  schwere: Schwere;
  ziel: string;
  verweis: ZielVerweis | null;
  text: string;
};

export type Akteur =
  | { art: "person" | "quelle"; id: string; name: string }
  | { art: "zentrale"; id: string };

export type AuditEintrag = {
  nummer: number;
  zeitpunkt: number;
  akteur: Akteur;
  aktion: string;
  ziel: string;
  verweis: ZielVerweis | null;
  grund: string;
};

export type EreignisFilter = { schwere?: Schwere[]; ziel?: string[] };

/** A server's token, shown once */
export type NeuesToken = { id: string; token: string };

export type Zentrale = {
  jetzt: () => number;
  ich: () => Promise<Antwort<Ich>>;
  mitglieder: () => Promise<Antwort<Mitglied[]>>;
  uebersicht: () => Promise<Antwort<Uebersicht>>;
  /** The last 13 months, newest first */
  verfuegbarkeit: (dienstId: string) => Promise<Antwort<MonatsVerfuegbarkeit[]>>;
  dienstAnlegen: (a: DienstAngaben) => Promise<Antwort<{ id: string }>>;
  dienstAendern: (id: string, a: DienstAngaben) => Promise<Antwort<{ id: string }>>;
  dienstEntfernen: (id: string) => Promise<Antwort<unknown>>;
  quelleAnlegen: (name: string) => Promise<Antwort<NeuesToken>>;
  tokenErneuern: (id: string) => Promise<Antwort<NeuesToken>>;
  quelleEntfernen: (id: string) => Promise<Antwort<unknown>>;
  ereignisse: (filter: EreignisFilter, weiter?: string) => Promise<Antwort<Seite<Ereignis>>>;
  audit: (weiter?: string) => Promise<Antwort<Seite<AuditEintrag>>>;
};

/** The query of a list: each filter value repeated, then the cursor */
export const abfrage = (filter: Record<string, string[] | undefined>, weiter?: string): string => {
  const q = new URLSearchParams();
  for (const [name, werte] of Object.entries(filter))
    for (const w of werte ?? []) q.append(name, w);
  if (weiter) q.set("weiter", weiter);
  const text = q.toString();
  return text ? `?${text}` : "";
};

const V1 = "/api/v1";
const dienst = (id: string) => `${V1}/dienste/${encodeURIComponent(id)}`;
const server = (id: string) => `${V1}/quellen/${encodeURIComponent(id)}`;

export const apiZentrale: Zentrale = {
  jetzt: () => Date.now(),
  ich: () => api(`${V1}/ich`),
  mitglieder: async () => {
    const a = await api<{ mitglieder: Mitglied[] }>(`${V1}/mitglieder`);
    return a.ok ? { ...a, daten: a.daten.mitglieder } : a;
  },
  uebersicht: () => api(`${V1}/uebersicht`),
  verfuegbarkeit: async (id) => {
    const a = await api<{ monate: MonatsVerfuegbarkeit[] }>(`${dienst(id)}/verfuegbarkeit`);
    return a.ok ? { ...a, daten: a.daten.monate } : a;
  },
  dienstAnlegen: (a) => api(`${V1}/dienste`, { body: a }),
  dienstAendern: (id, a) => api(dienst(id), { method: "PUT", body: a }),
  dienstEntfernen: (id) => api(dienst(id), { method: "DELETE" }),
  quelleAnlegen: (name) => api(`${V1}/quellen`, { body: { name } }),
  tokenErneuern: (id) => api(`${server(id)}/token`, { body: {} }),
  quelleEntfernen: (id) => api(server(id), { method: "DELETE" }),
  ereignisse: (filter, weiter) => api(`${V1}/ereignisse${abfrage(filter, weiter)}`),
  audit: (weiter) => api(`${V1}/audit${abfrage({}, weiter)}`),
};

const eingesetzt = { zentrale: apiZentrale };

export const zentrale = (): Zentrale => eingesetzt.zentrale;

export const zentraleEinsetzen = (neu: Zentrale): void => {
  eingesetzt.zentrale = neu;
};
