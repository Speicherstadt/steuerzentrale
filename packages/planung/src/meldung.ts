/*
 * What a server reports about itself (docs/meldung.md): its instances and checks of its own, as
 * plain data. The Zentrale only reads it; there is no way back to the server.
 */

/** Whether an instance runs, as its server sees it; `neustart`: it restarts again and again */
export const APP_ZUSTAENDE = ["laeuft", "gestoppt", "neustart", "fehler"] as const;
export type AppZustand = (typeof APP_ZUSTAENDE)[number];

export type InstanzMeldung = {
  zustand: AppZustand;
  version: string | null;
  /** The last successful backup, an instant */
  sicherungAm: number | null;
  speicherBytes: number | null;
  /** Closed on purpose, e.g. after the contract's end: not reachable is no fault */
  gesperrt: boolean;
};

export type ServerPruefung = { name: string; ok: boolean; text: string };
