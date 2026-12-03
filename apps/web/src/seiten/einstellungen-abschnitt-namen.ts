import { m } from "@steuerzentrale/ui";

/**
 * The sections of the settings with their title and the line on what each holds: no forms, so the
 * search (src/rahmen/palette-suche.ts) can name them without loading them
 */

export const ABSCHNITTE = [
  "werte",
  "backup",
  "dns",
  "melden",
  "konten",
  "zentrale",
  "darstellung",
] as const;
export type Abschnitt = (typeof ABSCHNITTE)[number];

export const ABSCHNITT_TEXTE: Record<Abschnitt, { titel: () => string; text: () => string }> = {
  werte: { titel: m.einst_nav_werte, text: m.einst_nav_werte_text },
  backup: { titel: m.einst_nav_backup, text: m.einst_nav_backup_text },
  dns: { titel: m.einst_nav_dns, text: m.einst_nav_dns_text },
  melden: { titel: m.einst_melden, text: m.einst_nav_melden_text },
  konten: { titel: m.einst_konten, text: m.einst_nav_konten_text },
  zentrale: { titel: m.app_name, text: m.einst_nav_zentrale_text },
  darstellung: { titel: m.einst_darstellung, text: m.einst_nav_darstellung_text },
};
