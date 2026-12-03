import { m } from "@steuerzentrale/ui";
import { createEffect, createSignal } from "solid-js";
import { titelVon } from "../daten/installation-ansicht.ts";
import type { InstallationsAktion } from "../daten/installationen.ts";
import type { Einzelansicht } from "../daten/installationen-laden.ts";
import { darfInstallieren, rolleLesen } from "../daten/rolle.ts";

/*
 * An action of an app's page named in the address (`/apps/<id>?aktion=neustart`), which the
 * search (src/rahmen/palette.tsx) links to: the page opens the dialog of the action, never runs
 * it. One rule says whether the page may offer it, the same the head and "Mehr …" apply.
 */

export const ADRESSAKTIONEN = ["neustart", "log", "nur_lesen"] as const;
export type Adressaktion = (typeof ADRESSAKTIONEN)[number];

export const AKTIONSNAME: Record<Adressaktion, () => string> = {
  neustart: m.aktion_neustart,
  log: m.aktion_log_auszug,
  nur_lesen: m.aktion_nur_lesen,
};

export type Ablehnung = "laeuft_nicht" | "nicht_angeboten" | "kein_recht";

const SCHLUESSEL: Record<Adressaktion, InstallationsAktion> = {
  neustart: "neustart",
  log: "log_auszug",
  nur_lesen: "nur_lesen",
};

/** Why the page cannot offer the action now, or undefined: the rule of "Neustart" and "Mehr …" */
export const ablehnung = (
  a: { zustand: string; aktionen: Record<InstallationsAktion, boolean> },
  aktion: Adressaktion,
  inhaber: boolean,
): Ablehnung | undefined => {
  if (a.zustand !== "laeuft") return "laeuft_nicht";
  if (!a.aktionen[SCHLUESSEL[aktion]]) return "nicht_angeboten";
  // only the owner takes "nur lesen" (Z-1204)
  if (aktion === "nur_lesen" && !inhaber) return "kein_recht";
  return undefined;
};

export const erlaubteAktionen = (
  a: { zustand: string; aktionen: Record<InstallationsAktion, boolean> },
  inhaber: boolean,
): Adressaktion[] => ADRESSAKTIONEN.filter((x) => ablehnung(a, x, inhaber) === undefined);

export type Abgelehnt = { aktion: Adressaktion; grund: Ablehnung };

/** The sentence for a refused action, with the title of the app ("Studio Lind · Haben") */
export const ablehnungsSatz = (x: Abgelehnt, a: Parameters<typeof titelVon>[0]): string => {
  const aktion = AKTIONSNAME[x.aktion]();
  const name = titelVon(a);
  if (x.grund === "laeuft_nicht") return m.palette_nein_laeuft_nicht({ aktion, name });
  if (x.grund === "nicht_angeboten") return m.palette_nein_nicht_angeboten({ aktion, name });
  return m.palette_nein_kein_recht({ aktion });
};

/**
 * Reacts to `aktion` in the address once the view belongs to it: takes it out of the address at
 * once (Back and reload must not open the dialog again), then either sets `start` for the button
 * that owns the action, or `abgelehnt` with the reason. `verbraucht` is called by the dialog's owner.
 */
export const createAdressaktion = (opt: {
  a: () => Einzelansicht;
  id: () => string;
  aktion: () => Adressaktion | undefined;
  bereinigen: () => void;
}) => {
  const [start, setStart] = createSignal<Adressaktion>();
  const [abgelehnt, setAbgelehnt] = createSignal<Abgelehnt>();
  const entscheiden = async (aktion: Adressaktion) => {
    // out of the effect's callback: the router's accessors read there would be an untracked read
    await Promise.resolve();
    const id = opt.id();
    opt.bereinigen();
    const rolle = await rolleLesen();
    // the app changed while the role was read: the answer belongs to the one left
    if (opt.id() !== id || opt.a().id !== id) return;
    // an unreadable role offers less, never more
    const grund = ablehnung(opt.a(), aktion, rolle.ok && darfInstallieren(rolle.daten));
    if (grund) setAbgelehnt({ aktion, grund });
    else setStart(aktion);
  };
  createEffect(
    // while the app changes the old view still shows the old app: it must not open the new one's dialog
    () => (opt.id() === opt.a().id ? opt.aktion() : undefined),
    (aktion) => {
      if (!aktion) return;
      setAbgelehnt(undefined);
      void entscheiden(aktion);
    },
  );
  return {
    start,
    verbraucht: () => setStart(undefined),
    abgelehnt,
    vergessen: () => setAbgelehnt(undefined),
  };
};
