import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";

/*
 * A table (DESIGN.md: head in `muted`, rows hover). On a phone it scrolls sideways; the scroll box is
 * focusable and named so a keyboard reaches what lies off screen (axe: scrollable-region-focusable).
 * With `liste` a phone (under 768 px) gets that list of entries instead, and the table starts at 768 px.
 */

export type Spalte = { name: string; class?: string };

export const Tabelle = (props: {
  name: string;
  spalten: Spalte[];
  minBreite: number;
  leer: string;
  anzahl: number;
  children: JSX.Element;
  rahmen?: boolean;
  /** The phone view: a `Liste` of `Eintrag`; a function, so it is built once */
  liste?: () => JSX.Element;
}) => (
  <>
    <section
      aria-label={props.name}
      tabindex="0"
      class={[
        // inline-size containment: the wide table scrolls here instead of widening the page
        "overflow-x-auto [contain:inline-size] focus-visible:outline-offset-[-2px]",
        props.rahmen !== false && "rounded-lg border",
        props.liste && "hidden md:block",
      ]}
    >
      <table class="w-full" style={{ "min-width": `${props.minBreite}px` }}>
        <thead class="bg-muted">
          <tr class="border-b">
            <For each={props.spalten}>
              {(spalte) => (
                <th
                  scope="col"
                  class={[
                    "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4",
                    spalte.class,
                  ]}
                >
                  {spalte.name}
                </th>
              )}
            </For>
          </tr>
        </thead>
        <tbody class="[&_tr:last-child]:border-0">
          <Show
            when={props.anzahl > 0}
            fallback={
              <tr>
                <td colspan={props.spalten.length} class="h-20 text-center text-muted-foreground">
                  {props.leer}
                </td>
              </tr>
            }
          >
            {props.children}
          </Show>
        </tbody>
      </table>
    </section>
    {/* shortcut: both views stay in the DOM and CSS picks one; with hundreds of rows per page use a media signal */}
    <Show when={props.liste}>
      {(liste) => (
        <div class="md:hidden">
          <Show
            when={props.anzahl > 0}
            fallback={
              <p class="flex h-20 items-center justify-center rounded-lg border px-4 text-center text-muted-foreground">
                {props.leer}
              </p>
            }
          >
            <div class="grid gap-6">{liste()()}</div>
          </Show>
        </div>
      )}
    </Show>
  </>
);

/** The phone's list: one frame, lines between the entries */
export const Liste = (props: { name: string; children: JSX.Element }) => (
  // biome-ignore lint/a11y/noRedundantRoles: Safari and VoiceOver drop the list semantics of a list without bullets
  <ul role="list" aria-label={props.name} class="divide-y overflow-hidden rounded-lg border">
    {props.children}
  </ul>
);

/** The link of an entry: its `after` covers the whole row, the focus ring is the row's */
export const EintragVerweis =
  "max-w-full min-w-0 break-words text-base/6 font-semibold focus-visible:outline-hidden after:absolute after:inset-0 after:content-['']";

export type Angabe = { name: string; wert: JSX.Element };

/** An entry: the link to its page with a state badge, under it exactly two facts as "Name: value" */
export const Eintrag = (props: {
  name: JSX.Element;
  badge?: JSX.Element;
  angaben: [Angabe, Angabe];
}) => (
  <li class="relative px-4 py-3 transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted active:bg-muted has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-foreground">
    <div class="flex min-w-0 flex-col items-start gap-1">
      {props.name}
      {props.badge}
    </div>
    <dl class="mt-1 grid gap-1">
      <For each={props.angaben}>
        {(a) => (
          <div class="flex gap-1">
            <dt class="shrink-0 text-muted-foreground">{a.name}:</dt>
            <dd class="min-w-0 break-words">{a.wert}</dd>
          </div>
        )}
      </For>
    </dl>
  </li>
);

/** A row; its cells get the table's padding */
export const Reihe = (props: { class?: string; children: JSX.Element }) => (
  <tr
    class={[
      "border-b align-top transition-colors hover:bg-muted [&>td]:p-2 [&>td:first-child]:pl-4 [&>td:last-child]:pr-4",
      props.class,
    ]}
  >
    {props.children}
  </tr>
);

/** A grey row between groups, such as the server above its installations */
export const Zwischenzeile = (props: { spalten: number; children: JSX.Element }) => (
  <tr class="border-b bg-muted">
    <td colspan={props.spalten} class="p-2 pl-4">
      {props.children}
    </td>
  </tr>
);
