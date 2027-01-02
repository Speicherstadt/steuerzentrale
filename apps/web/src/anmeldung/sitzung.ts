import type { EinrichtungAntwort } from "../../../zentrale/src/routes/konto.ts";
import { type Antwort, anfragen, api } from "./api.ts";
import { gemerkt, sitzungVerwerfen } from "./gemerkt.ts";

/**
 * Where a page sends the browser before it shows anything: the shell needs an account with its
 * second factor (docs/anmeldung.md). The server checks every route itself;
 * this only spares a page that would answer 401 or 403 everywhere.
 */
export type Zustand = "bereit" | "abgemeldet" | "einrichtung" | "unbekannt";

/** Pages outside the shell: they work without a session or set one up */
export const OHNE_RAHMEN = ["/anmelden", "/einrichtung", "/einladung", "/erster-inhaber"] as const;

export const ohneRahmen = (pfad: string): boolean =>
  OHNE_RAHMEN.some((frei) => pfad === frei || pfad.startsWith(`${frei}/`));

/** The page to go to instead, or nothing; without an answer the page loads and shows its error */
export const zielFuer = (pfad: string, zustand: Zustand): string | undefined => {
  if (ohneRahmen(pfad)) return undefined;
  if (zustand === "abgemeldet") return "/anmelden";
  if (zustand === "einrichtung") return "/einrichtung";
  return undefined;
};

export type Einrichtung = EinrichtungAntwort;

const EINRICHTUNG = "/api/v1/einrichtung";

export const einrichtungLesen = () => api<Einrichtung>(EINRICHTUNG);

const zustandAus = (antwort: Antwort<Einrichtung>): Zustand => {
  if (!antwort.ok) return antwort.status === 401 ? "abgemeldet" : "unbekannt";
  if (!antwort.daten.zweiterFaktor) return "einrichtung";
  return "bereit";
};

/** How long a ready session is taken as ready without asking: a tab left alone asks again first */
const BEREIT_GILT_MS = 5 * 60_000;

/**
 * The state of the session. Only "bereit" is kept, so a change of page does not wait for it; any
 * other state is asked for anew. If the session is forgotten (`api`) while the question is on its
 * way, the answer belongs to the one before, and the question is asked again.
 */
export const sitzungsZustand = async (): Promise<Zustand> => {
  const { sitzung } = gemerkt;
  if (Date.now() < sitzung.bereitBis) return "bereit";
  // not `api`: its own 401 would forget the session and ask without end
  const zustand = zustandAus(await anfragen<Einrichtung>(EINRICHTUNG));
  if (sitzung !== gemerkt.sitzung) return sitzungsZustand();
  if (zustand === "bereit") sitzung.bereitBis = Date.now() + BEREIT_GILT_MS;
  // a slower answer to an earlier question is not to say "bereit" after this one
  else sitzungVerwerfen();
  return zustand;
};

/**
 * The check the root route asks before a page of the shell; main.tsx puts it in. Without one (the
 * component tests, the demo mode) every page loads.
 */
let pruefen: (() => Promise<Zustand>) | undefined;

export const waechterEinsetzen = (pruefung: () => Promise<Zustand>): void => {
  pruefen = pruefung;
};

export const zielVor = async (pfad: string): Promise<string | undefined> =>
  pruefen && !ohneRahmen(pfad) ? zielFuer(pfad, await pruefen()) : undefined;

export const abmelden = () => api("/api/auth/sign-out", { body: {} });
