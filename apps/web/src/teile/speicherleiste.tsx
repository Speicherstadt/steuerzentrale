import type { JSX } from "@solidjs/web";
import { Button, cn, Dialog, Icon, m } from "@steuerzentrale/ui";
import { CircleCheck, CircleX, LoaderCircle, TriangleAlert } from "@steuerzentrale/ui/icons";
import { createEffect, createMemo, onCleanup, Show } from "solid-js";
import { type Speicher, type Speicherzustand, werteVon } from "./speicher.ts";

/*
 * The save state and the save bar of a form (DESIGN.md, "Speicherstand" and "Speicherleiste"):
 * the bar sticks to the foot of the window while the form is longer, with the state on the left
 * ("Alle Änderungen gespeichert" and so on) and "Verwerfen" and "Speichern" on the right. The
 * state itself is in speicher.ts.
 */

const SYMBOL = {
  gespeichert: CircleCheck,
  ungespeichert: TriangleAlert,
  speichert: LoaderCircle,
  fehlgeschlagen: CircleX,
};
const FARBE: Record<Speicherzustand, string> = {
  gespeichert: "text-muted-foreground",
  ungespeichert: "text-warn",
  speichert: "text-info",
  fehlgeschlagen: "text-destructive",
};
const TEXT: Record<Speicherzustand, () => string> = {
  gespeichert: m.speicher_gespeichert,
  ungespeichert: m.speicher_ungespeichert,
  speichert: m.speicher_speichert,
  fehlgeschlagen: m.speicher_fehlgeschlagen,
};

/** The state in words and a symbol; the status region is always there, so a change is announced */
export const Speicherstand = (props: { speicher: Speicher }) => {
  const z = () => props.speicher.zustand();
  return (
    <div class="grid min-w-0 content-start gap-2 md:flex-1">
      <p role="status" class={["flex items-start gap-2", { hidden: z() === "fehlgeschlagen" }]}>
        <Icon
          icon={SYMBOL[z()]}
          class={cn("h-5 shrink-0", FARBE[z()], z() === "speichert" && "animate-spin")}
        />
        <span
          class={[
            "min-w-0 break-words",
            z() === "gespeichert" ? "text-muted-foreground" : "font-medium",
          ]}
        >
          {TEXT[z()]()}
        </span>
      </p>
      <p role="alert" class={["flex items-start gap-2", { hidden: !props.speicher.fehler() }]}>
        <Icon icon={CircleX} class="h-5 shrink-0 text-destructive" />
        <span class="min-w-0 break-words">
          <span class="font-medium text-destructive">{m.speicher_fehlgeschlagen()}</span>{" "}
          {props.speicher.fehler()} {m.speicher_eingaben_da()}
        </span>
      </p>
      <Show when={z() === "fehlgeschlagen"}>
        <Button class="w-fit pointer-coarse:h-11" onClick={() => props.speicher.erneut()}>
          {m.speicher_erneut()}
        </Button>
      </Show>
    </div>
  );
};

/**
 * The foot of the form: the state, "Verwerfen" and "Speichern". `env(safe-area-inset-bottom)` is 0
 * until index.html has `viewport-fit=cover`; the 12 px (0.75rem) then stay
 */
export const Speicherleiste = (props: { speicher: Speicher }) => {
  // Tells the page how tall the bar is (`--speicherleiste-hoehe`, read by styles.css), so a field
  // focused with Tab stays above it, also when an error makes the bar tall
  const wurzel = document.documentElement;
  let diese: HTMLElement | undefined;
  const beobachter = new ResizeObserver((eintraege) => {
    const el = eintraege[0]?.target as HTMLElement | undefined;
    if (el) wurzel.style.setProperty("--speicherleiste-hoehe", `${el.offsetHeight}px`);
  });
  onCleanup(() => {
    beobachter.disconnect();
    // a bar left (a form built before this one is gone) now sets the height, else it is not needed
    const andere = [...document.querySelectorAll<HTMLElement>("[data-speicherleiste]")].find(
      (b) => b !== diese,
    );
    if (andere) wurzel.style.setProperty("--speicherleiste-hoehe", `${andere.offsetHeight}px`);
    else wurzel.style.removeProperty("--speicherleiste-hoehe");
  });
  return (
    <div
      ref={(el) => {
        diese = el;
        beobachter.observe(el);
      }}
      data-speicherleiste
      class="sticky bottom-0 z-10 grid gap-3 border-t bg-background pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:flex md:items-start md:justify-between md:gap-4 md:pb-3"
    >
      <Speicherstand speicher={props.speicher} />
      <div class="grid grid-cols-2 gap-2 md:flex md:shrink-0">
        <Button
          class="pointer-coarse:h-11"
          disabled={
            !(props.speicher.geaendert() || props.speicher.fehler()) || props.speicher.laeuft()
          }
          onClick={() => props.speicher.verwerfen()}
        >
          {m.speicher_verwerfen()}
        </Button>
        <Button
          class="pointer-coarse:h-11 aria-disabled:pointer-events-none aria-disabled:opacity-50"
          type="submit"
          variant="primary"
          // not `disabled`: the button keeps the focus while it saves; `speichern` ignores the click
          aria-disabled={props.speicher.laeuft() ? "true" : undefined}
        >
          {m.knopf_speichern()}
        </Button>
      </div>
    </div>
  );
};

/** The form with its save bar; `senden` gets the trimmed fields and returns "" or the reason it failed */
export const Speicherformular = (props: {
  speicher: Speicher;
  daten: () => unknown; // what the form shows as saved
  senden: (werte: Record<string, string>, formular: HTMLFormElement) => Promise<string>;
  class?: string;
  children: JSX.Element;
}) => {
  const schluessel = createMemo(() => JSON.stringify(props.daten())); // effects do not compare
  createEffect(schluessel, () => props.speicher.neueDaten());
  return (
    <form
      ref={(el) => props.speicher.binden(el)}
      class={["flex flex-col", props.class]}
      onInput={() => props.speicher.pruefen()}
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const werte = werteVon(form);
        void props.speicher.speichern(() => props.senden(werte, form));
      }}
    >
      {/* inert while it saves: what is typed then would count as saved, but was not sent */}
      <div class="contents" inert={props.speicher.laeuft()}>
        {props.children}
      </div>
      <Speicherleiste speicher={props.speicher} />
    </form>
  );
};

/** "Änderungen verwerfen?" before leaving with unsaved changes; beside the form, not in it */
export const VerwerfenDialog = (props: { speicher: Speicher; bereich: string }) => (
  <Dialog
    open={props.speicher.offen()}
    onClose={() => props.speicher.bleiben()}
    title={m.speicher_frage_titel()}
    description={m.speicher_frage_text({ bereich: props.bereich })}
  >
    <div class="flex flex-col gap-2 sm:flex-row sm:justify-end">
      <Button class="pointer-coarse:h-11 max-sm:order-2" onClick={() => props.speicher.gehen()}>
        {m.speicher_verwerfen()}
      </Button>
      <Button
        class="pointer-coarse:h-11 max-sm:order-1"
        variant="primary"
        autofocus
        onClick={() => props.speicher.bleiben()}
      >
        {m.speicher_frage_bleiben()}
      </Button>
    </div>
  </Dialog>
);
