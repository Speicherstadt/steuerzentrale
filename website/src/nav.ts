import type { Nav } from "@speicherstadt/docs";

/**
 * The sidebar: file without .md, then its name, also the title of a page without its own `title:`. A new page in docs/
 * is added here.
 */
export const nav: Nav = [
  ["index", "Steuerzentrale"],
  {
    label: "Betrieb",
    items: [
      ["installation", "Installation"],
      ["uebersicht", "Übersicht und Betrieb"],
      ["meldung", "Server melden ihre Instanzen"],
      ["aussen", "Prüfung von außen und Verfügbarkeit"],
      ["benachrichtigungen", "Benachrichtigungen und Webhooks"],
      ["anmeldung", "Anmeldung und Rollen"],
      ["zentrale-sichern", "Zentrale sichern"],
      ["sicherheit", "Sicherheit"],
    ],
  },
  {
    label: "Entwicklung",
    items: [
      ["mitwirken", "Mitwirken"],
      ["entwicklung", "Entwicklung"],
      ["release", "Release"],
    ],
  },
];
