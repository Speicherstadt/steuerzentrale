import type { JSX } from "@solidjs/web";
import { m } from "@steuerzentrale/ui";
import { createFileRoute, Link } from "@tanstack/solid-router";
import { For, Show } from "solid-js";
import { Benachrichtigungen } from "../seiten/einstellungen-melden.tsx";
import { Server } from "../seiten/einstellungen-server.tsx";
import { Darstellung, Konten } from "../seiten/einstellungen-teile.tsx";
import { Seitenkopf } from "../teile/karte.tsx";

/**
 * The settings, one section at a time: a list on the left, the one chosen in the URL (?tab=) on the
 * right; the servers without one. On a phone the list is one row of names that scrolls.
 */

const ABSCHNITTE = ["server", "melden", "konten", "darstellung"] as const;
type Abschnitt = (typeof ABSCHNITTE)[number];

const EINTRAEGE: Record<
  Abschnitt,
  { titel: () => string; text: () => string; inhalt: () => JSX.Element }
> = {
  server: { titel: m.nav_server, text: m.einst_nav_server_text, inhalt: () => <Server /> },
  melden: {
    titel: m.einst_melden,
    text: m.einst_nav_melden_text,
    inhalt: () => <Benachrichtigungen />,
  },
  konten: { titel: m.einst_konten, text: m.einst_nav_konten_text, inhalt: () => <Konten /> },
  darstellung: {
    titel: m.einst_darstellung,
    text: m.einst_nav_darstellung_text,
    inhalt: () => <Darstellung />,
  },
};

const Verweis = (props: { id: Abschnitt; gewaehlt: boolean }) => (
  <li class="shrink-0">
    <Link
      to="/einstellungen"
      search={{ tab: props.id }}
      replace
      aria-current={props.gewaehlt ? "page" : undefined}
      class="group block cursor-pointer rounded-lg px-3 py-1.5 whitespace-nowrap text-muted-foreground hover:bg-accent/60 hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:text-foreground lg:px-3.5 lg:py-2.5 lg:whitespace-normal lg:text-foreground"
    >
      <span class="block font-medium">{EINTRAEGE[props.id].titel()}</span>
      <span class="hidden text-muted-foreground group-aria-[current=page]:text-foreground lg:block">
        {EINTRAEGE[props.id].text()}
      </span>
    </Link>
  </li>
);

const Einstellungen = () => {
  const suche = Route.useSearch();
  const gewaehlt = (): Abschnitt => suche().tab ?? "server";
  return (
    <div class="grid gap-6">
      <Seitenkopf titel={m.nav_einstellungen()} text={m.einst_text()} />
      <div class="grid gap-4 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] lg:items-start lg:gap-8">
        <nav aria-label={m.einst_abschnitte()} class="min-w-0">
          <ul class="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:overflow-visible lg:px-0">
            <For each={ABSCHNITTE}>{(id) => <Verweis id={id} gewaehlt={gewaehlt() === id} />}</For>
          </ul>
        </nav>
        <div class="grid min-w-0 gap-4">
          <For each={ABSCHNITTE}>
            {(id) => <Show when={gewaehlt() === id}>{EINTRAEGE[id].inhalt()}</Show>}
          </For>
        </div>
      </div>
    </div>
  );
};

export const Route = createFileRoute("/einstellungen")({
  validateSearch: (suche: Record<string, unknown>): { tab?: Abschnitt } => {
    const tab = ABSCHNITTE.find((r) => r === suche.tab);
    return tab ? { tab } : {};
  },
  component: Einstellungen,
});
