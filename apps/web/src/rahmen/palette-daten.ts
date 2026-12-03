import { createEffect, createMemo, createSignal } from "solid-js";
import type { Antwort } from "../anmeldung/api.ts";
import type { InstallationAnsicht } from "../daten/installation-ansicht.ts";
import { type InstallationsAktion, installationenQuelle } from "../daten/installationen.ts";
import { type Uebersicht, uebersichtLaden } from "../daten/installationen-laden.ts";
import { kundenQuelle } from "../daten/kunden.ts";
import { darfInstallieren, rolleLesen } from "../daten/rolle.ts";
import type { Kunde } from "../daten/typen.ts";
import { type Adressaktion, erlaubteAktionen } from "../seiten/aktion-adresse.ts";
import { aktionsKandidaten, type Quellen, zuPruefen } from "./palette-suche.ts";

/*
 * What the palette reads beside the pages' own lists: the role, and the actions an installation's
 * manifest offers. Everything is a GET; the palette never writes. Each opening reads anew and
 * keeps the answers only until it closes: no storage, no cache between openings.
 */

/** From this long on a wait is shown (DESIGN.md: under 400 ms nothing), and said to be long */
const LADEN_SICHTBAR_MS = 400;
const LADEN_LANG_MS = 10_000;
/** The manifests are asked once the typing paused */
const PRUEFEN_MS = 150;

/** What decides the actions of an installation: its state and the actions its manifest offers */
export type AktionsStand = { zustand: string; aktionen: Record<InstallationsAktion, boolean> };

/** Null when the Zentrale refuses: the actions of that installation are then left out */
const aktionenLesen = async (id: string): Promise<AktionsStand | null> => {
  const r = await installationenQuelle().installation(id);
  return r.ok ? { zustand: r.daten.zustand, aktionen: r.daten.aktionen } : null;
};

/** Whether the role may do what only the owner does; an unreadable role offers less, never more */
const inhaberLesen = async (): Promise<boolean> => {
  const r = await rolleLesen();
  return r.ok && darfInstallieren(r.daten);
};

/**
 * Which actions the apps named by the query offer: read once the typing paused, each manifest
 * once per opening. A refusal leaves the actions of that app out and shows in `ausgefallen`.
 */
export const createAktionspruefung = (
  apps: () => InstallationAnsicht[],
  frage: () => string,
  inhaber: () => boolean,
) => {
  let lauf = 0;
  let angefragt = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const [geprueft, setGeprueft] = createSignal<ReadonlyMap<string, AktionsStand | null>>(new Map());
  const kandidaten = createMemo(() => zuPruefen(aktionsKandidaten(apps(), frage())));

  const pruefen = async (ids: string[], mein: number) => {
    const stand = await Promise.all(ids.map(async (id) => [id, await aktionenLesen(id)] as const));
    if (mein === lauf) setGeprueft((alt) => new Map([...alt, ...stand]));
  };

  createEffect(
    () => kandidaten(),
    (ids) => {
      const mein = lauf;
      timer = setTimeout(() => {
        const neu = ids.filter((id) => !angefragt.has(id));
        for (const id of neu) angefragt.add(id);
        if (neu.length > 0) void pruefen(neu, mein);
      }, PRUEFEN_MS);
      return () => clearTimeout(timer);
    },
  );

  return {
    erlaubt: createMemo(
      (): ReadonlyMap<string, Adressaktion[]> =>
        new Map([...geprueft()].map(([id, s]) => [id, s ? erlaubteAktionen(s, inhaber()) : []])),
    ),
    /** The query names apps whose manifests are not read yet: "no hits" would be premature */
    ausstehend: createMemo(() => kandidaten().some((id) => !geprueft().has(id))),
    ausgefallen: createMemo(() => [...geprueft().values()].includes(null)),
    zuruecksetzen: () => {
      clearTimeout(timer);
      lauf++;
      angefragt = new Set();
      setGeprueft(new Map());
    },
    erneut: () => {
      const kaputt = [...geprueft()].filter(([, s]) => s === null).map(([id]) => id);
      if (kaputt.length === 0) return;
      setGeprueft((alt) => new Map([...alt].filter(([id]) => !kaputt.includes(id))));
      void pruefen(kaputt, lauf);
    },
  };
};

/**
 * The lists of apps with servers and of customers, and the role, read at each opening; a late
 * answer of an earlier opening is dropped. `wartend` counts what is still being read, `spaet` is 1
 * after 400 ms and 2 after 10 s of waiting.
 */
export const createQuellen = () => {
  let lauf = 0;
  let zeiten: ReturnType<typeof setTimeout>[] = [];
  const [uebersicht, setUebersicht] = createSignal<Uebersicht>();
  const [kunden, setKunden] = createSignal<Kunde[]>([]);
  const [inhaber, setInhaber] = createSignal(false);
  const [ausfall, setAusfall] = createSignal({ apps: false, kunden: false });
  const [wartend, setWartend] = createSignal(0);
  const [spaet, setSpaet] = createSignal(0);

  const holen = <T>(
    art: "apps" | "kunden",
    lesen: () => Promise<Antwort<T>>,
    setzen: (daten: T) => void,
  ) => {
    const mein = lauf;
    setWartend((n) => n + 1);
    void lesen().then((a) => {
      if (mein !== lauf) return;
      if (a.ok) setzen(a.daten);
      setAusfall((x) => ({ ...x, [art]: !a.ok }));
      setWartend((n) => n - 1);
    });
  };
  const ladeApps = () => holen("apps", uebersichtLaden, setUebersicht);
  const ladeKunden = () => holen("kunden", () => kundenQuelle().liste(), setKunden);

  const beenden = () => {
    for (const t of zeiten) clearTimeout(t);
    zeiten = [];
    lauf++;
    setUebersicht(undefined);
    setKunden([]);
    setInhaber(false);
    setAusfall({ apps: false, kunden: false });
    setWartend(0);
    setSpaet(0);
  };

  return {
    quellen: createMemo(
      (): Quellen => ({
        apps: uebersicht()?.installationen ?? [],
        server: uebersicht()?.server ?? [],
        kunden: kunden(),
      }),
    ),
    inhaber,
    ausfall,
    wartend,
    spaet,
    beenden,
    starten: () => {
      beenden();
      const mein = lauf;
      zeiten = [
        setTimeout(() => setSpaet(1), LADEN_SICHTBAR_MS),
        setTimeout(() => setSpaet(2), LADEN_LANG_MS),
      ];
      void inhaberLesen().then((ja) => {
        if (mein === lauf) setInhaber(ja);
      });
      ladeApps();
      ladeKunden();
    },
    /** Reads again only what failed */
    erneut: () => {
      if (ausfall().apps) ladeApps();
      if (ausfall().kunden) ladeKunden();
    },
  };
};
