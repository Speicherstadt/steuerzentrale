import { m } from "@steuerzentrale/ui";
import {
  FileText,
  HardDrive,
  type IconNode,
  Lock,
  RotateCw,
  Settings,
  Users,
} from "@steuerzentrale/ui/icons";
import type { InstallationAnsicht } from "../daten/installation-ansicht.ts";
import type { ServerAnsicht } from "../daten/server-ansicht.ts";
import type { Kunde } from "../daten/typen.ts";
import { ADRESSAKTIONEN, type Adressaktion, AKTIONSNAME } from "../seiten/aktion-adresse.ts";
import {
  ABSCHNITT_TEXTE,
  ABSCHNITTE,
  type Abschnitt,
} from "../seiten/einstellungen-abschnitt-namen.ts";
import { appIcon } from "../teile/app-icon.ts";
import { GRUPPEN, type Pfad } from "./navigation.ts";

/*
 * The search of the palette (docs/plan.md, issue 102), as pure functions: what it finds in the
 * pages, apps, servers, customers and actions it is given, in which order and how many. It reads
 * nothing and writes nothing; the query is never a regular expression.
 */

export type Quellen = {
  apps: InstallationAnsicht[];
  server: ServerAnsicht[];
  kunden: Kunde[];
};

/** Where a hit leads; `zielAdresse` writes it as an address */
export type Ziel =
  | { art: "bereich"; pfad: Pfad }
  | { art: "einstellungen"; tab?: Abschnitt }
  | { art: "app"; id: string; aktion?: Adressaktion }
  | { art: "server"; id: string }
  | { art: "kunde"; id: string };

export type Treffer = {
  /** Stays the same while the hit stays in the list: the selection follows it */
  id: string;
  icon: IconNode;
  name: string;
  zusatz: string;
  ziel: Ziel;
};

export type GruppenId = "seiten" | "apps" | "server" | "kunden" | "aktionen";

export type Gruppenansicht = { id: GruppenId; titel: string; treffer: Treffer[] };

export const zielAdresse = (z: Ziel): string => {
  if (z.art === "bereich") return z.pfad;
  if (z.art === "einstellungen") return z.tab ? `/einstellungen?tab=${z.tab}` : "/einstellungen";
  if (z.art === "app") return z.aktion ? `/apps/${z.id}?aktion=${z.aktion}` : `/apps/${z.id}`;
  return `/${z.art === "server" ? "server" : "kunden"}/${z.id}`;
};

// NFC first: "ä" typed as a + combining diaeresis (macOS file names, some keyboards) must become ae too
/** Whether the address `ort` is the target's page or one below it; "/apps/12" is not "/apps/1" */
export const angekommen = (ort: string, ziel: string): boolean =>
  ort === ziel || ort.startsWith(`${ziel}/`);

const klein = (t: string) => t.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("de");

const UMSCHRIFT: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

/** Two keys for one text: German spelling (ä→ae, ß→ss) and plain letters (ä→a, é→e) */
export const schluessel = (t: string) => ({
  de: klein(t).replace(/[äöüß]/g, (z) => UMSCHRIFT[z] ?? z),
  schlicht: klein(t).replace(/ß/g, "ss").normalize("NFD").replace(/\p{M}/gu, ""),
});

type Schluessel = ReturnType<typeof schluessel>;
const ARTEN = ["de", "schlicht"] as const;

/** A word of the name starts with the query, not in the middle of a word ("Server 1", "Backup-Ziel") */
const wortAnfang = (name: string, q: string): boolean => {
  for (let i = name.indexOf(q); i >= 0; i = name.indexOf(q, i + 1))
    if (!/[\p{L}\p{N}]$/u.test(name.slice(0, i))) return true;
  return false;
};

/** 0 the name starts with the query, 1 a word of it does, 2 it contains it, 3 only all words are somewhere */
const rangMit = (name: string, alles: string, q: string): number | undefined => {
  if (name.startsWith(q)) return 0;
  if (wortAnfang(name, q)) return 1;
  if (name.includes(q)) return 2;
  return q.split(" ").every((w) => alles.includes(w)) ? 3 : undefined;
};

/** The rank of a name with its other fields, or undefined; `verb`: a word must be in the name itself */
const rangVon = (name: string, felder: string[], q: Schluessel, verb = false) => {
  const n = schluessel(name);
  const alles = schluessel([name, ...felder].join(" "));
  const raenge = ARTEN.map((k) =>
    verb && !q[k].split(" ").some((w) => n[k].includes(w))
      ? undefined
      : rangMit(n[k], alles[k], q[k]),
  ).filter((r) => r !== undefined);
  return raenge.length > 0 ? Math.min(...raenge) : undefined;
};

type Eintrag = Treffer & { felder: string[] };

const ordnung = new Intl.Collator("de", { numeric: true, sensitivity: "base" });

/** The entries that match, by rank, name and additional text; the source's order for the rest */
const gefunden = (eintraege: Eintrag[], q: Schluessel): Eintrag[] =>
  eintraege
    .flatMap((e) => {
      const rang = rangVon(e.name, e.felder, q);
      return rang === undefined ? [] : [{ e, rang }];
    })
    .sort(
      (a, b) =>
        a.rang - b.rang ||
        ordnung.compare(a.e.name, b.e.name) ||
        ordnung.compare(a.e.zusatz, b.e.zusatz),
    )
    .map((x) => x.e);

const seitenEintraege = (): Eintrag[] => [
  ...GRUPPEN.flatMap((g) =>
    g.bereiche.map(
      (b): Eintrag => ({
        id: `seite:${b.pfad}`,
        icon: b.icon,
        name: b.name(),
        zusatz: g.name(),
        felder: [g.name()],
        ziel: { art: "bereich", pfad: b.pfad },
      }),
    ),
  ),
  ...ABSCHNITTE.map(
    (tab): Eintrag => ({
      id: `seite:einstellungen:${tab}`,
      icon: Settings,
      name: ABSCHNITT_TEXTE[tab].titel(),
      zusatz: m.nav_einstellungen(),
      felder: [ABSCHNITT_TEXTE[tab].text(), m.nav_einstellungen()],
      // "Werte für Apps" is the page without a section in the address
      ziel: { art: "einstellungen", ...(tab === "werte" ? {} : { tab }) },
    }),
  ),
];

const appEintraege = (apps: InstallationAnsicht[]): Eintrag[] =>
  apps
    .filter((a) => a.zustand !== "entfernt")
    .map((a) => ({
      id: `app:${a.id}`,
      icon: appIcon(a.appIcon),
      name: a.appName,
      zusatz: `${a.kundeName} · ${a.serverName}`,
      // the four fields the list of apps searches (daten/apps-liste.ts)
      felder: [a.kundeName, a.serverName, a.host],
      ziel: { art: "app", id: a.id },
    }));

const serverEintraege = (server: ServerAnsicht[]): Eintrag[] =>
  server.map((s) => ({
    id: `server:${s.id}`,
    icon: HardDrive,
    name: s.name,
    zusatz: s.host ?? "",
    felder: s.host ? [s.host] : [],
    ziel: { art: "server", id: s.id },
  }));

const kundenEintraege = (kunden: Kunde[]): Eintrag[] =>
  kunden.map((k) => ({
    id: `kunde:${k.id}`,
    icon: Users,
    name: k.name,
    zusatz: k.kontakt.name || k.kontakt.email,
    felder: [k.kontakt.name, k.kontakt.email, k.kuerzel],
    ziel: { art: "kunde", id: k.id },
  }));

const AKTION_ICON: Record<Adressaktion, IconNode> = {
  neustart: RotateCw,
  log: FileText,
  nur_lesen: Lock,
};

/** An action of a running app that the query names; whether the manifest and role allow it is checked later */
export type AktionsKandidat = { a: InstallationAnsicht; aktion: Adressaktion };

/** The longest query taken; the field has the same `maxlength` */
export const MAX_FRAGE = 100;
const MIN_AKTION = 2;

/** The actions the query names, for every running app, the best match first */
export const aktionsKandidaten = (
  apps: InstallationAnsicht[],
  frage: string,
): AktionsKandidat[] => {
  const q = schluessel(frage.slice(0, MAX_FRAGE));
  if (q.schlicht.length < MIN_AKTION) return [];
  return apps
    .filter((a) => a.zustand === "laeuft")
    .flatMap((a) =>
      ADRESSAKTIONEN.flatMap((aktion) => {
        const rang = rangVon(AKTIONSNAME[aktion](), [a.appName, a.kundeName], q, true);
        return rang === undefined ? [] : [{ a, aktion, rang }];
      }),
    )
    .sort(
      (x, y) =>
        x.rang - y.rang ||
        ordnung.compare(x.a.appName, y.a.appName) ||
        ordnung.compare(x.a.kundeName, y.a.kundeName),
    )
    .map(({ a, aktion }) => ({ a, aktion }));
};

const PRUEFEN = 8;

/**
 * The installations whose manifest is read to see which actions it offers: the first ones of the
 * candidates. shortcut: only the first 8 are asked (each one is a request for a manifest), so "neustart"
 * alone shows the actions of 8 apps at most; upgrade when the list of installations carries `aktionen` itself.
 */
export const zuPruefen = (kandidaten: AktionsKandidat[]): string[] =>
  [...new Set(kandidaten.map((k) => k.a.id))].slice(0, PRUEFEN);

const SEITEN_MAX = 8;
const GRUPPE_MAX = 5;

const titelMit = (name: string, gezeigt: number, gesamt: number) =>
  gesamt > gezeigt ? m.palette_gruppe_mehr({ name, gezeigt, gesamt }) : name;

const gruppe = (
  id: GruppenId,
  name: string,
  alle: Eintrag[],
  grenze: number,
  mitZahl = true,
): Gruppenansicht[] => {
  if (alle.length === 0) return [];
  const treffer = alle.slice(0, grenze).map(({ felder: _, ...t }) => t);
  return [{ id, titel: mitZahl ? titelMit(name, treffer.length, alle.length) : name, treffer }];
};

/**
 * What the query finds, in the fixed order pages, apps, servers, customers, actions; a group
 * without a hit is missing. `erlaubt` says per installation which actions its manifest and the
 * role allow (read by the palette for the candidates of `zuPruefen`). An empty query lists the
 * areas of the sidebar only.
 */
export const suchen = (
  quellen: Quellen,
  frage: string,
  erlaubt: ReadonlyMap<string, Adressaktion[]>,
): Gruppenansicht[] => {
  const text = frage.slice(0, MAX_FRAGE);
  const q = schluessel(text);
  const seiten = m.palette_gruppe_seiten();
  if (!q.de) {
    const bereiche = seitenEintraege().filter((e) => e.ziel.art === "bereich");
    return gruppe("seiten", seiten, bereiche, bereiche.length);
  }
  const aktionen = aktionsKandidaten(quellen.apps, text)
    .filter((k) => erlaubt.get(k.a.id)?.includes(k.aktion))
    .map(
      ({ a, aktion }): Eintrag => ({
        id: `aktion:${a.id}:${aktion}`,
        icon: AKTION_ICON[aktion],
        name: AKTIONSNAME[aktion](),
        zusatz: `${a.appName} · ${a.kundeName}`,
        felder: [],
        ziel: { art: "app", id: a.id, aktion },
      }),
    );
  return [
    ...gruppe("seiten", seiten, gefunden(seitenEintraege(), q), SEITEN_MAX),
    ...gruppe("apps", m.nav_apps(), gefunden(appEintraege(quellen.apps), q), GRUPPE_MAX),
    ...gruppe("server", m.nav_server(), gefunden(serverEintraege(quellen.server), q), GRUPPE_MAX),
    ...gruppe("kunden", m.nav_kunden(), gefunden(kundenEintraege(quellen.kunden), q), GRUPPE_MAX),
    // the number of actions is not named: they arrive late and change with the manifests
    ...gruppe("aktionen", m.palette_gruppe_aktionen(), aktionen, GRUPPE_MAX, false),
  ];
};
