import type { AussenStand, InstanzMeldung } from "@steuerzentrale/planung";
import type {
  AuditEintrag,
  Dienst,
  DienstAngaben,
  Ereignis,
  Quelle,
  Uebersicht,
  Zentrale,
} from "../daten/zentrale.ts";
import { berlin, gestern, heute, JETZT, minutenVorher } from "./zeit.ts";

/*
 * A made-up operator in memory that answers as the Zentrale's API does, for the demo, the
 * screenshots and the component tests. A change lasts until the page reloads.
 */

const TAG = 86_400_000;

const gruen = (ms: number): AussenStand => ({
  zustand: "gruen",
  grund: { code: "erreichbar", werte: { status: "200", ms: String(ms) } },
  seit: berlin("2026-11-02", "08:00"),
  geprueftAm: minutenVorher(1),
});

const monat = (rot: number) => {
  const gemessen = 27_000;
  const anteil = (gemessen - rot) / gemessen;
  return { jahr: 2026, monat: 11, minuten: gemessen, gemessen, rot, anteil };
};

const dienst = (
  id: string,
  name: string,
  quelleId: string | null,
  teil: { rot?: number; gb?: number; meldung?: Partial<InstanzMeldung> } & Partial<
    Omit<Dienst, "meldung">
  > = {},
): Dienst => {
  const { rot = 0, gb = 1, meldung, ...rest } = teil;
  return {
    id,
    name,
    adresse: `https://${id}.example.org`,
    pfad: quelleId ? "/api/health" : "/",
    angelegtAm: berlin("2026-09-01", "10:00"),
    quelleId,
    aussen: gruen(80),
    zertifikatBis: JETZT + 61 * TAG,
    verfuegbarkeit: monat(rot),
    meldung: quelleId
      ? {
          zustand: "laeuft",
          version: "0.19.1",
          sicherungAm: heute("03:12"),
          speicherBytes: gb * 1024 ** 3,
          gesperrt: false,
          ...meldung,
        }
      : null,
    ...rest,
  };
};

const DIENSTE: Dienst[] = [
  dienst("atelier-nord", "Atelier Nord", "s1", {
    rot: 214,
    gb: 2.4,
    aussen: {
      zustand: "rot",
      grund: { code: "health", werte: { status: "503" } },
      seit: heute("07:31"),
      geprueftAm: minutenVorher(1),
    },
  }),
  dienst("baeckerei-sued", "Bäckerei Süd", "s1", {
    gb: 0.8,
    meldung: { sicherungAm: berlin("2026-11-18", "03:09") },
  }),
  dienst("buchladen", "Buchladen am Markt", "s1", { rot: 3, gb: 1.6 }),
  dienst("fahrrad-west", "Fahrrad West", "s2", { gb: 4.1, zertifikatBis: JETZT + 9 * TAG }),
  dienst("gaertnerei", "Gärtnerei Grün", "s2", { gb: 0.4, meldung: { version: "0.19.0" } }),
  dienst("tischlerei", "Tischlerei Ost", "s2", {
    gb: 1.1,
    meldung: { zustand: "gestoppt", gesperrt: true },
  }),
  dienst("wiki", "Wiki", null, { rot: 1 }),
];

const QUELLEN: Quelle[] = [
  {
    id: "s1",
    name: "Server 1",
    angelegtAm: berlin("2026-09-01", "10:00"),
    gemeldetAm: minutenVorher(3),
    still: false,
    pruefungen: [
      { name: "Platte", ok: false, text: "86 % belegt" },
      { name: "Arbeitsspeicher", ok: true, text: "61 % belegt" },
    ],
  },
  {
    id: "s2",
    name: "Server 2",
    angelegtAm: berlin("2026-10-12", "09:00"),
    gemeldetAm: minutenVorher(2),
    still: false,
    pruefungen: [
      { name: "Platte", ok: true, text: "42 % belegt" },
      { name: "Arbeitsspeicher", ok: true, text: "55 % belegt" },
    ],
  },
];

const BEFUNDE: Uebersicht["befunde"] = [
  {
    ziel: "dienst:atelier-nord",
    art: "stoerung",
    merkmal: "",
    schwere: "fehler",
    text: "Atelier Nord: von außen nicht erreichbar (Antwort HTTP 503)",
    seit: heute("07:31"),
  },
  {
    ziel: "dienst:fahrrad-west",
    art: "zertifikat",
    merkmal: "",
    schwere: "warn",
    text: "Fahrrad West: Zertifikat läuft in 9 Tagen ab",
    seit: berlin("2026-11-15", "10:42"),
  },
  {
    ziel: "dienst:baeckerei-sued",
    art: "sicherung",
    merkmal: "",
    schwere: "warn",
    text: "Bäckerei Süd: letztes Backup vor 55 Stunden",
    seit: gestern("15:09"),
  },
  {
    ziel: "quelle:s1",
    art: "pruefung",
    merkmal: "Platte",
    schwere: "warn",
    text: "Server 1: Platte: 86 % belegt",
    seit: heute("02:10"),
  },
];

const ereignisse = (): Ereignis[] => {
  const offen = BEFUNDE.map((b, n): Ereignis => {
    const [art, id = ""] = b.ziel.split(":");
    const name = b.text.slice(0, b.text.indexOf(":"));
    return {
      ereignisId: `e${n}`,
      zeitpunkt: b.seit,
      art: b.art,
      schwere: b.schwere,
      ziel: b.ziel,
      verweis: { art: art === "quelle" ? "quelle" : "dienst", id, name },
      text: b.text,
    };
  });
  return [
    ...offen,
    {
      ereignisId: "e9",
      zeitpunkt: gestern("17:12"),
      art: "stoerung_behoben",
      schwere: "info" as const,
      ziel: "dienst:buchladen",
      verweis: { art: "dienst" as const, id: "buchladen", name: "Buchladen am Markt" },
      text: "Buchladen am Markt: von außen nicht erreichbar (Verbindung: Zeitüberschreitung)",
    },
  ].sort((a, b) => b.zeitpunkt - a.zeitpunkt);
};

const AUDIT: AuditEintrag[] = [
  {
    nummer: 2,
    zeitpunkt: gestern("09:20"),
    akteur: { art: "person", id: "demo-1", name: "Jana Beispiel" },
    aktion: "dienst.anlegen",
    ziel: "dienste:wiki",
    verweis: { art: "dienst", id: "wiki", name: "Wiki" },
    grund: "Dienst angelegt",
  },
  {
    nummer: 1,
    zeitpunkt: berlin("2026-10-12", "09:00"),
    akteur: { art: "person", id: "demo-1", name: "Jana Beispiel" },
    aktion: "quelle.anlegen",
    ziel: "quellen:s2",
    verweis: { art: "quelle", id: "s2", name: "Server 2" },
    grund: "Server angelegt",
  },
];

const ok = <T>(daten: T) => ({ ok: true as const, status: 200, daten });
const fehlt = (fehler: string) => ({ ok: false as const, status: 404, fehler });

const host = (a: DienstAngaben) => a.adresse.replace(/\/$/, "").toLowerCase();

export const demoZentrale = (
  start: Uebersicht = { befunde: BEFUNDE, dienste: DIENSTE, quellen: QUELLEN },
): Zentrale => {
  let stand = structuredClone(start);
  const token = (id: string) => ok({ id, token: `demo-token-${id}` });
  return {
    jetzt: () => JETZT,
    ich: async () =>
      ok({
        name: "Jana Beispiel",
        email: "jana@example.org",
        rolle: "inhaber" as const,
        faktor: "passkey" as const,
        betreiber: { betreiberId: "demo", name: "Beispiel-Hosting" },
      }),
    mitglieder: async () =>
      ok([
        {
          nutzerId: "demo-1",
          name: "Jana Beispiel",
          email: "jana@example.org",
          rolle: "inhaber" as const,
          angelegtAm: berlin("2026-09-01", "10:00"),
        },
        {
          nutzerId: "demo-2",
          name: "Ole Beispiel",
          email: "ole@example.org",
          rolle: "mitglied" as const,
          angelegtAm: berlin("2026-10-05", "14:00"),
        },
      ]),
    uebersicht: async () => ok(structuredClone(stand)),
    verfuegbarkeit: async (id) => {
      const d = stand.dienste.find((x) => x.id === id);
      return d ? ok([d.verfuegbarkeit, { ...monat(4), monat: 10 }]) : fehlt("kein_dienst");
    },
    dienstAnlegen: async (a) => {
      const id = `demo-${stand.dienste.length + 1}`;
      const neu = dienst(id, a.name, null, { adresse: host(a), pfad: a.pfad, aussen: null });
      stand = { ...stand, dienste: [...stand.dienste, neu] };
      return ok({ id });
    },
    dienstAendern: async (id, a) => {
      stand = {
        ...stand,
        dienste: stand.dienste.map((d) =>
          d.id === id ? { ...d, name: a.name, adresse: host(a), pfad: a.pfad } : d,
        ),
      };
      return ok({ id });
    },
    dienstEntfernen: async (id) => {
      stand = { ...stand, dienste: stand.dienste.filter((d) => d.id !== id) };
      return ok({ id });
    },
    quelleAnlegen: async (name) => {
      const id = `demo-${stand.quellen.length + 1}`;
      const neu: Quelle = {
        id,
        name,
        angelegtAm: JETZT,
        gemeldetAm: null,
        still: false,
        pruefungen: [],
      };
      stand = { ...stand, quellen: [...stand.quellen, neu] };
      return token(id);
    },
    tokenErneuern: async (id) => token(id),
    quelleEntfernen: async (id) => {
      stand = {
        ...stand,
        quellen: stand.quellen.filter((q) => q.id !== id),
        dienste: stand.dienste.filter((d) => d.quelleId !== id),
      };
      return ok(null);
    },
    ereignisse: async (f) =>
      ok({
        eintraege: ereignisse().filter(
          (e) =>
            (!f.schwere || f.schwere.includes(e.schwere)) && (!f.ziel || f.ziel.includes(e.ziel)),
        ),
        weiter: null,
      }),
    audit: async () => ok({ eintraege: AUDIT, weiter: null }),
  };
};
