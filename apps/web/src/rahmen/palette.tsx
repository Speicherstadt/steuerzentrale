import { Button, Icon, m, wrapFocus } from "@steuerzentrale/ui";
import { CircleX, Search } from "@steuerzentrale/ui/icons";
import { useNavigate, useRouter } from "@tanstack/solid-router";
import { createUniqueId, onSettled, Show } from "solid-js";
import { optionId, Trefferliste } from "./palette-liste.tsx";
import { paletteBinden } from "./palette-steuerung.ts";
import { angekommen, MAX_FRAGE, type Ziel, zielAdresse } from "./palette-suche.ts";
import { createPalette } from "./palette-zustand.ts";

/**
 * The palette (DESIGN.md, "Kommandopalette"): Ctrl+K or ⌘K, or the button, opens a modal <dialog> with
 * one field above the hits in groups; a hit goes to its page, an action to the dialog of its page.
 * On a phone it fills the screen, so the field sits above the keyboard. Nothing animates, as with
 * every key command. It stands in the shell only: sign-in and setup have no shortcut.
 */

type Navigieren = ReturnType<typeof useNavigate>;

const gehe = (navigate: Navigieren, z: Ziel) => {
  if (z.art === "bereich") return navigate({ to: z.pfad });
  if (z.art === "einstellungen")
    return navigate({ to: "/einstellungen", search: z.tab ? { tab: z.tab } : {} });
  if (z.art === "app")
    return navigate({
      to: "/apps/$id",
      params: { id: z.id },
      search: z.aktion ? { aktion: z.aktion } : {},
    });
  if (z.art === "server") return navigate({ to: "/server/$id", params: { id: z.id } });
  return navigate({ to: "/kunden/$id", params: { id: z.id } });
};

type PaletteZustand = ReturnType<typeof createPalette>;

/** The field above the hits, and on a phone the button that closes the screen */
const Eingabe = (props: { p: PaletteZustand; basis: string }) => {
  const { p, basis } = props;
  return (
    <div class="flex h-14 shrink-0 items-center border-b px-4 md:h-12 md:px-3">
      <Icon icon={Search} class="shrink-0 text-muted-foreground" />
      <input
        ref={p.feldRef}
        id={`${basis}-feld`}
        type="text"
        role="combobox"
        aria-label={m.palette_feld()}
        aria-autocomplete="list"
        aria-expanded={p.zeilen().length > 0 ? "true" : "false"}
        aria-controls={`${basis}-liste`}
        // the list may be absent while it is read, so the field carries it; the e2e specs wait on it
        aria-busy={p.laedt() ? "true" : undefined}
        aria-activedescendant={
          p.gewaehltIndex() >= 0 ? optionId(basis, p.gewaehltIndex()) : undefined
        }
        aria-describedby={`${basis}-tasten`}
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
        enterkeyhint="go"
        maxlength={MAX_FRAGE}
        placeholder={m.palette_platzhalter()}
        // the ring of the field is the palette's focus: inside the row, or the dialog would clip it
        class="h-full min-w-0 flex-1 bg-transparent px-2 text-base -outline-offset-2 placeholder:text-muted-foreground md:text-sm"
        onInput={(e) => p.eingabe(e.currentTarget.value)}
        onKeyDown={p.taste}
      />
      <button
        type="button"
        class="h-11 shrink-0 rounded-md px-3 text-sm font-medium hover:bg-accent md:hidden"
        onClick={() => p.schliessen()}
      >
        {m.ui_close()}
      </button>
    </div>
  );
};

/** What the palette says: the wait, the help or "no hits", the count for a screen reader, a failed source */
const Meldungen = (props: { p: PaletteZustand; basis: string }) => {
  const { p, basis } = props;
  return (
    <>
      <div role="status" id={`${basis}-status`}>
        <p
          class={[
            "min-w-0 px-4 py-2 text-sm text-muted-foreground [overflow-wrap:anywhere] md:px-3",
            { hidden: !p.status() },
          ]}
        >
          {p.status()}
        </p>
        <span class="sr-only">{p.ansage()}</span>
      </div>
      <Show when={p.fehler()}>
        {(text) => (
          <div
            role="alert"
            class="flex items-start gap-2 border-b bg-destructive-surface px-4 py-2 text-sm md:px-3"
          >
            <Icon icon={CircleX} class="mt-0.5 shrink-0 text-destructive" />
            <p class="min-w-0 flex-1 [overflow-wrap:anywhere]">{text()}</p>
            <Button class="pointer-coarse:h-11" onClick={() => p.erneut()}>
              {m.palette_erneut()}
            </Button>
          </div>
        )}
      </Show>
    </>
  );
};

export const Palette = () => {
  const navigate = useNavigate();
  const router = useRouter();
  const basis = createUniqueId();
  const p = createPalette({
    navigieren: async (z) => {
      try {
        await gehe(navigate, z);
      } catch {
        return false;
      }
      const ziel = zielAdresse(z).split("?")[0] ?? "/";
      const ort = router.state.location.pathname;
      return angekommen(ort, ziel);
    },
    zeigen: (i) =>
      document.getElementById(optionId(basis, i))?.scrollIntoView?.({ block: "nearest" }),
  });
  // on the whole shell while it is on screen, in the capture phase: a field that stops its keys cannot hide it
  onSettled(() => {
    document.addEventListener("keydown", p.kuerzel, { capture: true });
    const ab = paletteBinden(p.oeffnen);
    return () => {
      document.removeEventListener("keydown", p.kuerzel, { capture: true });
      ab();
    };
  });
  return (
    <dialog
      ref={p.dialogRef}
      aria-label={m.palette_titel()}
      onClose={() => p.geschlossen()}
      onKeyDown={(e) => wrapFocus(e, e.currentTarget)}
      onClick={(e) => {
        if (e.target === e.currentTarget) p.schliessen();
      }}
      class="fixed m-0 p-0 flex-col bg-background text-foreground backdrop:bg-overlay open:flex max-md:inset-0 max-md:h-dvh max-md:max-h-none max-md:w-full max-md:max-w-none md:mx-auto md:mt-[12svh] md:mb-auto md:w-[min(36rem,calc(100vw-2rem))] md:rounded-xl md:border md:border-border md:shadow-xl"
    >
      <Eingabe p={p} basis={basis} />
      <p id={`${basis}-tasten`} class="sr-only">
        {m.palette_hilfe_tasten()}
      </p>
      <Meldungen p={p} basis={basis} />
      <Show when={p.zeilen().length > 0}>
        <Trefferliste
          basis={basis}
          gruppen={p.gruppen()}
          gewaehlt={p.gewaehlt()}
          onZeiger={(t) => p.waehlenMit(t.id)}
          onWaehlen={(t) => void p.waehlen(t)}
        />
      </Show>
      <div
        aria-hidden="true"
        class="hidden h-8 shrink-0 items-center gap-3 border-t px-3 text-xs text-muted-foreground md:flex"
      >
        {m.palette_fuss()}
      </div>
    </dialog>
  );
};
