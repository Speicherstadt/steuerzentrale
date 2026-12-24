import { createMemo, createSignal } from "solid-js";
import type { Antwort } from "../anmeldung/api.ts";
import { type Uebersicht, uebersichtLaden } from "../daten/installationen-laden.ts";
import { kundenQuelle } from "../daten/kunden.ts";
import { darfInstallieren, rolleLesen } from "../daten/rolle.ts";
import type { Kunde } from "../daten/typen.ts";
import type { Quellen } from "./palette-suche.ts";

/*
 * What the palette reads: the pages' own lists, where an installation names the actions its
 * manifest offers, and the role. Everything is a GET; the palette never writes. Each opening reads anew and
 * keeps the answers only until it closes: no storage, no cache between openings.
 */

/** From this long on a wait is shown (DESIGN.md: under 400 ms nothing), and said to be long */
const LADEN_SICHTBAR_MS = 400;
const LADEN_LANG_MS = 10_000;
/** Whether the role may do what only the owner does; an unreadable role offers less, never more */
const inhaberLesen = async (): Promise<boolean> => {
  const r = await rolleLesen();
  return r.ok && darfInstallieren(r.daten);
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
      // counted as a wait: until the role is known, the actions of the owner are missing
      setWartend((n) => n + 1);
      void inhaberLesen().then((ja) => {
        if (mein !== lauf) return;
        setInhaber(ja);
        setWartend((n) => n - 1);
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
