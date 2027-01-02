import type { AuditZeile } from "../../../zentrale/src/modules/betrieb/audit.ts";
import type {
  Ereignis,
  EreignisFilter as FilterDerZentrale,
} from "../../../zentrale/src/modules/betrieb/ereignisse.ts";
import type { Seite } from "../../../zentrale/src/modules/betrieb/seite.ts";
import type { OhneAngaben } from "../../../zentrale/src/routes/deps.ts";
import type {
  DienstAngaben,
  DienstAntwort,
  QuelleEingabe,
  TokenAntwort,
  UebersichtAntwort,
  VerfuegbarkeitAntwort,
} from "../../../zentrale/src/routes/dienste.ts";
import type { IchAntwort } from "../../../zentrale/src/routes/konto.ts";
import type { MitgliederAntwort } from "../../../zentrale/src/routes/mitglieder.ts";
import { type Antwort, api } from "../anmeldung/api.ts";

/*
 * Everything the pages read and write, as the Zentrale's API answers (apps/zentrale, src/routes):
 * its types come from there, so a change of an answer turns `tsc` red here. The demo and the
 * component tests put in another source with the same answers (src/demo).
 */

export type { DienstAngaben, Ereignis, Seite };

export type Ich = IchAntwort;
export type Rolle = Ich["rolle"];
export type Mitglied = MitgliederAntwort["mitglieder"][number];

export type Uebersicht = UebersichtAntwort;
export type OffenerBefund = Uebersicht["befunde"][number];
export type Dienst = Uebersicht["dienste"][number];
/** A server that reports */
export type Quelle = Uebersicht["quellen"][number];
export type Verfuegbarkeit = VerfuegbarkeitAntwort["monate"];

export type Schwere = Ereignis["schwere"];
/** The filters the pages set; the Zentrale takes any text as a severity, the pages only a known one */
export type EreignisFilter = Pick<FilterDerZentrale, "schwere" | "ziel"> & { schwere?: Schwere[] };

/** An entry without the content of the change, which no page shows */
export type AuditEintrag = Omit<AuditZeile, "inhalt">;
export type Akteur = AuditEintrag["akteur"];
export type ZielVerweis = NonNullable<AuditEintrag["verweis"]>;

/** A server's token, shown once */
export type NeuesToken = TokenAntwort;

export type Zentrale = {
  jetzt: () => number;
  ich: () => Promise<Antwort<Ich>>;
  mitglieder: () => Promise<Antwort<Mitglied[]>>;
  uebersicht: () => Promise<Antwort<Uebersicht>>;
  /** The last 13 months, newest first */
  verfuegbarkeit: (dienstId: string) => Promise<Antwort<Verfuegbarkeit>>;
  dienstAnlegen: (a: DienstAngaben) => Promise<Antwort<DienstAntwort>>;
  dienstAendern: (id: string, a: DienstAngaben) => Promise<Antwort<DienstAntwort>>;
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
    const a = await api<MitgliederAntwort>(`${V1}/mitglieder`);
    return a.ok ? { ...a, daten: a.daten.mitglieder } : a;
  },
  uebersicht: () => api(`${V1}/uebersicht`),
  verfuegbarkeit: async (id) => {
    const a = await api<VerfuegbarkeitAntwort>(`${dienst(id)}/verfuegbarkeit`);
    return a.ok ? { ...a, daten: a.daten.monate } : a;
  },
  dienstAnlegen: (a) => api(`${V1}/dienste`, { body: a }),
  dienstAendern: (id, a) => api(dienst(id), { method: "PUT", body: a }),
  dienstEntfernen: (id) => api(dienst(id), { method: "DELETE" }),
  quelleAnlegen: (name) => api(`${V1}/quellen`, { body: { name } satisfies QuelleEingabe }),
  tokenErneuern: (id) => api(`${server(id)}/token`, { body: {} satisfies OhneAngaben }),
  quelleEntfernen: (id) => api(server(id), { method: "DELETE" }),
  ereignisse: (filter, weiter) => api(`${V1}/ereignisse${abfrage(filter, weiter)}`),
  audit: (weiter) => api(`${V1}/audit${abfrage({}, weiter)}`),
};

const eingesetzt = { zentrale: apiZentrale };

export const zentrale = (): Zentrale => eingesetzt.zentrale;

export const zentraleEinsetzen = (neu: Zentrale): void => {
  eingesetzt.zentrale = neu;
};
