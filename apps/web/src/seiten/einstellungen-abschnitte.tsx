import type { JSX } from "@solidjs/web";
import { m } from "@steuerzentrale/ui";
import { Link } from "@tanstack/solid-router";
import { For, Show } from "solid-js";
import { bestand } from "../daten/quelle.ts";
import { ABSCHNITT_TEXTE, ABSCHNITTE, type Abschnitt } from "./einstellungen-abschnitt-namen.ts";
import { AppWerte } from "./einstellungen-apps.tsx";
import { BackupZielReiter } from "./einstellungen-backup.tsx";
import { Dns } from "./einstellungen-dns.tsx";
import { Benachrichtigungen } from "./einstellungen-melden.tsx";
import { Darstellung, Konten, Zentrale } from "./einstellungen-teile.tsx";

/*
 * The sections of the settings (docs/plan.md, "Navigation (Oberfläche 2026-11)"; the approved
 * mockup "Einstellungen"): a list on the left, each with a line on what it holds, the one chosen in
 * the URL (?tab=) and shown on the right. On a phone the list is one row of names that scrolls.
 */

type Eintrag = { inhalt: () => JSX.Element };

const EINTRAEGE: Record<Abschnitt, Eintrag> = {
  werte: { inhalt: () => <AppWerte /> },
  backup: { inhalt: () => <BackupZielReiter /> },
  dns: { inhalt: () => <Dns /> },
  melden: { inhalt: () => <Benachrichtigungen /> },
  konten: { inhalt: () => <Konten /> },
  zentrale: { inhalt: () => <Zentrale b={bestand()} /> },
  darstellung: { inhalt: () => <Darstellung /> },
};

const Verweis = (props: { id: Abschnitt }) => (
  <li class="shrink-0">
    <Link
      to="/einstellungen"
      // "Werte für Apps" is the page without a section in the URL (routes/einstellungen.tsx)
      search={props.id === "werte" ? {} : { tab: props.id }}
      replace
      // the router marks the link of the section shown as the current page (aria-current)
      activeOptions={{ exact: true }}
      class="group block cursor-pointer rounded-lg px-3 py-1.5 whitespace-nowrap text-muted-foreground hover:bg-accent/60 hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:text-foreground lg:px-3.5 lg:py-2.5 lg:whitespace-normal lg:text-foreground"
    >
      <span class="block font-medium">{ABSCHNITT_TEXTE[props.id].titel()}</span>
      <span class="hidden text-muted-foreground group-aria-[current=page]:text-foreground lg:block">
        {ABSCHNITT_TEXTE[props.id].text()}
      </span>
    </Link>
  </li>
);

/** The list of sections, the one shown marked as the current page */
export const AbschnittListe = () => (
  <nav aria-label={m.einst_abschnitte()} class="min-w-0">
    <ul class="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:overflow-visible lg:px-0">
      <For each={ABSCHNITTE}>{(id) => <Verweis id={id} />}</For>
    </ul>
  </nav>
);

/** What the chosen section holds */
export const AbschnittInhalt = (props: { gewaehlt: Abschnitt }) => (
  <div class="grid min-w-0 gap-4">
    <For each={ABSCHNITTE}>
      {(id) => <Show when={props.gewaehlt === id}>{EINTRAEGE[id].inhalt()}</Show>}
    </For>
  </div>
);
