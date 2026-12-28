import type { Nav } from "@speicherstadt/docs";

/**
 * The sidebar: file without .md, then its name, also the title of a page without its own `title:`. A new page in docs/
 * is added here.
 */
export const nav: Nav = [
  ["index", "Steuerzentrale"],
  ["ueberblick", "Dokumentation"],
  {
    label: "Einrichten und betreiben",
    items: [
      ["installation", "Installation"],
      ["anmeldung", "Anmeldung und Rollen"],
      ["zentrale-sichern", "Zentrale sichern"],
    ],
  },
  {
    label: "Beobachten und benachrichtigen",
    items: [
      ["uebersicht", "Übersicht und Betrieb"],
      ["aussen", "Prüfung von außen"],
      ["benachrichtigungen", "Benachrichtigungen"],
    ],
  },
  {
    label: "Anbinden und absichern",
    items: [
      ["meldung", "Server melden ihre Instanzen"],
      ["webhooks", "Webhooks und API"],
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
