import { Icon, m } from "@steuerzentrale/ui";
import { CircleX, type IconNode, Info, TriangleAlert } from "@steuerzentrale/ui/icons";
import { For, Show } from "solid-js";
import { type Ereignis, type Schwere, zentrale } from "../daten/zentrale.ts";
import { zeitpunkt } from "../format/zeit.ts";
import { ZielLink } from "./verweise.tsx";

/** The list of events and its symbols (DESIGN.md, "Bausteine") */

const SCHWERE: Record<Schwere, { icon: IconNode; farbe: string; text: () => string }> = {
  fehler: { icon: CircleX, farbe: "text-destructive", text: () => m.schwere_krit() },
  warn: { icon: TriangleAlert, farbe: "text-warn", text: () => m.schwere_warn() },
  info: { icon: Info, farbe: "text-muted-foreground", text: () => m.schwere_info() },
};

/** A symbol with its meaning for screen readers: colour and shape are not read aloud */
export const SchwereSymbol = (props: { schwere: Schwere }) => (
  <span class="flex size-8 shrink-0 items-center justify-center rounded-md border">
    <Icon
      icon={SCHWERE[props.schwere].icon}
      class={SCHWERE[props.schwere].farbe}
      label={SCHWERE[props.schwere].text()}
    />
  </span>
);

/** Events as the Zentrale lists them, each with its target as a link */
export const Ereignisliste = (props: { ereignisse: Ereignis[] }) => (
  <Show
    when={props.ereignisse.length > 0}
    fallback={<p class="text-muted-foreground">{m.ereignisse_keine()}</p>}
  >
    <ul class="grid grid-cols-[minmax(0,1fr)] gap-4">
      <For each={props.ereignisse}>
        {(e) => (
          <li class="flex min-w-0 items-start gap-3">
            <SchwereSymbol schwere={e.schwere} />
            <div class="min-w-0 flex-1">
              <p class="font-medium leading-snug">
                <ZielLink ziel={e.ziel} verweis={e.verweis} />
              </p>
              <p class="mt-0.5 break-words text-muted-foreground">{e.text}</p>
            </div>
            <span class="shrink-0 text-xs tabular-nums text-muted-foreground">
              {zeitpunkt(e.zeitpunkt, zentrale().jetzt())}
            </span>
          </li>
        )}
      </For>
    </ul>
  </Show>
);
