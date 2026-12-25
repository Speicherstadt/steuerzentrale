import type { Ruhezeit, Schwere } from "@steuerzentrale/planung";
import type { Empfaenger } from "../../../zentrale/src/modules/benachrichtigung/index.ts";
import type {
  BenachrichtigungenAntwort,
  EinstellungenEingabe,
  EmpfaengerEingabe,
  EntfernenEingabe,
  TestAntwort,
} from "../../../zentrale/src/routes/benachrichtigungen.ts";
import type { OhneAngaben } from "../../../zentrale/src/routes/deps.ts";
import { type Antwort, api } from "../anmeldung/api.ts";

/*
 * The operator's notifications (docs/benachrichtigungen.md), for the settings'
 * tab "Benachrichtigungen": mail server, quiet hours, recipients and the newest deliveries, as
 * GET /api/v1/benachrichtigungen answers. The SMTP password and a webhook's URL and key go only to
 * the Zentrale and never come back.
 */

export type { EinstellungenEingabe, Empfaenger, Ruhezeit, Schwere };
export type Benachrichtigungen = BenachrichtigungenAntwort;
export type Smtp = NonNullable<Benachrichtigungen["smtp"]>;
export type Sicherheit = Smtp["sicherheit"];
export type Zustellung = Benachrichtigungen["zustellungen"][number];

export type NeuerEmpfaenger = EmpfaengerEingabe;

export type BenachrichtigungsQuelle = {
  lesen: () => Promise<Antwort<Benachrichtigungen>>;
  /** A password left out keeps the one set */
  setzen: (neu: EinstellungenEingabe) => Promise<Antwort<Benachrichtigungen>>;
  anlegen: (neu: NeuerEmpfaenger) => Promise<Antwort<Empfaenger>>;
  entfernen: (empfaengerId: string) => Promise<Antwort<null>>;
  testen: (empfaengerId: string) => Promise<Antwort<TestAntwort>>;
};

const PFAD = "/api/v1/benachrichtigungen";

export const apiBenachrichtigungen: BenachrichtigungsQuelle = {
  lesen: () => api<Benachrichtigungen>(PFAD),
  setzen: (neu) => api<Benachrichtigungen>(PFAD, { method: "PUT", body: neu }),
  anlegen: (neu) => api<Empfaenger>(`${PFAD}/empfaenger`, { body: neu }),
  entfernen: (id) =>
    api<null>(`${PFAD}/empfaenger/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: {} satisfies EntfernenEingabe,
    }),
  testen: (id) =>
    api<TestAntwort>(`${PFAD}/empfaenger/${encodeURIComponent(id)}/test`, {
      body: {} satisfies OhneAngaben,
    }),
};

let quelle: BenachrichtigungsQuelle = apiBenachrichtigungen;

export const benachrichtigungsQuelle = (): BenachrichtigungsQuelle => quelle;

export const benachrichtigungsQuelleEinsetzen = (neu: BenachrichtigungsQuelle): void => {
  quelle = neu;
};

/**
 * A signing key for a new webhook, made in the browser: 32 random bytes as base64url (43
 * characters). The interface shows it once, before saving; the Zentrale never sends it back
 */
export const neuerSchluessel = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
};
