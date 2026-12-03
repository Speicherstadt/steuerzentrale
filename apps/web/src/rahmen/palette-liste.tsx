import { Icon, m } from "@steuerzentrale/ui";
import { createMemo, For, Show } from "solid-js";
import type { Gruppenansicht, Treffer } from "./palette-suche.ts";

/*
 * The hits of the palette as a listbox with groups (WAI-ARIA APG, "Listbox with grouped options").
 * The focus never leaves the field: a row only shows `aria-selected`. No transition: the
 * selection changes with every arrow key.
 */

export const optionId = (basis: string, index: number) => `${basis}-o${index}`;

type Zeile = { t: Treffer; i: number };

export const Trefferliste = (props: {
  basis: string;
  gruppen: Gruppenansicht[];
  gewaehlt: Treffer | undefined;
  onZeiger: (t: Treffer) => void;
  onWaehlen: (t: Treffer) => void;
}) => {
  // each hit with its place in the whole list, which names its option
  const mitPlatz = createMemo(() => {
    let n = 0;
    return props.gruppen.map((g) => ({
      g,
      zeilen: g.treffer.map((t): Zeile => ({ t, i: n++ })),
    }));
  });
  return (
    <div
      id={`${props.basis}-liste`}
      role="listbox"
      aria-label={m.palette_liste()}
      class="min-h-0 flex-1 scroll-pt-7 overflow-y-auto overscroll-contain md:max-h-[min(24rem,60svh)] md:flex-none"
    >
      <For each={mitPlatz()}>
        {(x) => (
          // biome-ignore lint/a11y/useSemanticElements: the pattern "Listbox with grouped options" (WAI-ARIA APG) is role="group" in a listbox; a fieldset is not allowed there
          <div role="group" aria-labelledby={`${props.basis}-g-${x.g.id}`}>
            <div
              role="presentation"
              id={`${props.basis}-g-${x.g.id}`}
              class="flex h-7 items-center px-4 text-xs font-medium text-muted-foreground md:px-3"
            >
              {x.g.titel}
            </div>
            <For each={x.zeilen}>
              {(z) => (
                // biome-ignore lint/a11y/useKeyWithClickEvents: the keys are the field's; the focus never moves to a row (aria-activedescendant)
                // biome-ignore lint/a11y/useFocusableInteractive: Biome looks for React's tabIndex; Solid writes the attribute tabindex, which is set here
                <div
                  role="option"
                  tabindex={-1}
                  id={optionId(props.basis, z.i)}
                  aria-selected={props.gewaehlt?.id === z.t.id ? "true" : "false"}
                  class={[
                    "flex min-h-11 cursor-pointer items-center gap-3 border-l-2 px-4 py-2 md:px-3",
                    props.gewaehlt?.id === z.t.id
                      ? "border-foreground bg-accent"
                      : "border-transparent",
                  ]}
                  // the pointer, not mouseenter: scrolling under a resting mouse must not move the choice
                  onPointerMove={(e) => {
                    if (e.pointerType !== "touch") props.onZeiger(z.t);
                  }}
                  // the focus stays in the field, so the keyboard of a phone stays up
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => props.onWaehlen(z.t)}
                >
                  <Icon icon={z.t.icon} class="shrink-0 text-muted-foreground" />
                  <div class="flex min-w-0 flex-1 flex-col md:flex-row md:items-baseline md:gap-3">
                    <span class="text-sm font-medium [overflow-wrap:anywhere]">{z.t.name}</span>
                    <Show when={z.t.zusatz}>
                      <span class="text-xs text-muted-foreground [overflow-wrap:anywhere] md:ml-auto md:text-right">
                        {z.t.zusatz}
                      </span>
                    </Show>
                  </div>
                </div>
              )}
            </For>
          </div>
        )}
      </For>
    </div>
  );
};
