import type { MovedAnchors } from "@speicherstadt/docs";

/** Abschnitte, die auf andere Seiten umgezogen sind: Alte Links landen weiter richtig (check:dist prüft die Ziele). */
export const movedAnchors: MovedAnchors = {
  benachrichtigungen: {
    "signatur-prufen": "webhooks#signatur-prufen",
    "nur-offentliche-adressen": "sicherheit#nur-offentliche-adressen",
    api: "webhooks#api",
  },
};
