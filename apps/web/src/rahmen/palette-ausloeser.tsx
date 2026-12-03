import { Button, Icon, m } from "@steuerzentrale/ui";
import { Search } from "@steuerzentrale/ui/icons";
import { istMac, paletteOeffnen } from "./palette-steuerung.ts";

/*
 * The two ways to open the palette without the shortcut, one per width and never both: the icon in
 * the header below md, where a phone has no keyboard shortcut, the field with its shortcut at the
 * top of the sidebar from md on.
 */

/** What the shortcut is called here: ⌘K on a Mac, else Ctrl+K in the language of the page */
export const kuerzelText = (): string => (istMac() ? "⌘K" : m.palette_kuerzel());

const kuerzelTasten = () => (istMac() ? "Meta+K" : "Control+K");

export const PaletteKnopf = () => (
  <Button
    variant="ghost"
    size="touch"
    class="md:hidden"
    data-palette-ausloeser
    aria-label={m.palette_oeffnen()}
    aria-haspopup="dialog"
    onClick={() => paletteOeffnen()}
  >
    <Icon icon={Search} />
  </Button>
);

export const PaletteFeld = () => (
  <div class="hidden px-2 pb-1 md:block">
    <button
      type="button"
      aria-haspopup="dialog"
      data-palette-ausloeser
      aria-keyshortcuts={kuerzelTasten()}
      title={m.ui_search_shortcut({ key: kuerzelText() })}
      class="flex h-8 w-full items-center gap-2 rounded-md border border-input bg-background px-2 text-muted-foreground hover:bg-accent pointer-coarse:h-11"
      onClick={() => paletteOeffnen()}
    >
      <Icon icon={Search} />
      <span class="flex-1 text-left">{m.palette_oeffnen()}</span>
      {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: the hint inside the button is no stop of its own; hidden, the button's name stays "Suchen" (WCAG 2.5.3) and aria-keyshortcuts says the key */}
      <kbd aria-hidden="true" class="rounded border border-border px-1 font-mono text-xs">
        {kuerzelText()}
      </kbd>
    </button>
  </div>
);
