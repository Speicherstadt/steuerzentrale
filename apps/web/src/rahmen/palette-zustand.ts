import { getLocale, m, nextIndex } from "@steuerzentrale/ui";
import { createEffect, createMemo, createSignal } from "solid-js";
import { createAktionspruefung, createQuellen } from "./palette-daten.ts";
import { istMac, kuerzelGedrueckt } from "./palette-steuerung.ts";
import { type Gruppenansicht, suchen, type Treffer, type Ziel } from "./palette-suche.ts";

/*
 * The state of the palette: the query, the selection and what to say, and how it opens and closes
 * with the focus (DESIGN.md, "Kommandopalette"). What it reads is in palette-daten.ts. Nothing is
 * written and nothing goes to the browser's storage.
 */

/** The announcement for a screen reader waits until the typing paused */
const ANSAGE_MS = 300;

/** Page keys jump to the ends, as Home and End would, which stay with the text of the field */
const SPRUNG: Record<string, string> = {
  ArrowDown: "ArrowDown",
  ArrowUp: "ArrowUp",
  PageDown: "End",
  PageUp: "Home",
};

export type PaletteHilfen = {
  /** Goes to the target; true when the address is the target's afterwards (a blocker may refuse) */
  navigieren: (ziel: Ziel) => Promise<boolean>;
  /** Scrolls the option of this index into view */
  zeigen: (index: number) => void;
};

const inhalt = () => document.getElementById("inhalt");

/** The trigger of the current width: the field in the sidebar from md, the icon in the head below */
const sichtbarerAusloeser = () =>
  [...document.querySelectorAll<HTMLElement>("[data-palette-ausloeser]")].find(
    (e) => e.getClientRects().length > 0,
  );

/**
 * The <dialog> and the focus: where it came from is remembered, and given back on closing unless a
 * hit leaves the page. `beimOeffnen` resets what the palette keeps.
 */
const createDialog = (beimOeffnen: () => void, beimSchliessen: () => void) => {
  let dialog: HTMLDialogElement | undefined;
  let feld: HTMLInputElement | undefined;
  // the element that had the focus before; undefined while closed, null when none had it
  let von: HTMLElement | null | undefined;

  // where the focus was while a hit left the page: given back if the navigation is refused
  let gemerkt: HTMLElement | null | undefined;

  /** To the element it came from while that is shown; else the trigger of this width, else the page */
  const zurueck = (ziel: HTMLElement | null | undefined) =>
    (ziel?.isConnected && ziel.getClientRects().length > 0
      ? ziel
      : (sichtbarerAusloeser() ?? inhalt())
    )?.focus();

  const aufraeumen = (fokus: boolean) => {
    beimSchliessen();
    if (von === undefined) return;
    const ziel = von;
    von = undefined;
    if (fokus) zurueck(ziel);
    else gemerkt = ziel;
  };

  /** Closes; `fokus`: the focus goes back to where it was (not after a hit, which leaves the page) */
  const schliessen = (fokus = true) => {
    if (dialog?.open) dialog.close();
    aufraeumen(fokus);
    // close() hands the focus to the trigger, where a held Enter would click it and open the palette again
    if (!fokus) inhalt()?.focus();
  };

  const oeffnen = () => {
    if (!dialog || !feld) return;
    if (dialog.open) return schliessen();
    if (document.querySelector("dialog[open]")) return;
    const a = document.activeElement;
    von = a instanceof HTMLElement && a !== document.body ? a : null;
    feld.value = "";
    beimOeffnen();
    // in the same event as the click or the key: iOS shows the keyboard only for a focus set there
    dialog.showModal();
    feld.focus({ preventScroll: true });
  };

  return {
    oeffnen,
    schliessen,
    geschlossen: () => aufraeumen(true),
    zurueckGeben: () => zurueck(gemerkt),
    istDialog: (el: Element | null) => el === dialog,
    fokusInsFeld: () => feld?.focus(),
    dialogRef: (el: HTMLDialogElement) => {
      dialog = el;
    },
    feldRef: (el: HTMLInputElement) => {
      feld = el;
    },
  };
};

/** The groups for the query, the hits in one list, and the one chosen */
const createTreffer = (
  gruppen: () => Gruppenansicht[],
  frage: () => string,
  aktiv: () => string | undefined,
) => {
  const zeilen = createMemo(() => gruppen().flatMap((g) => g.treffer));
  // with text in the field the first hit is chosen until an arrow chooses another; empty, none is
  const gewaehlt = createMemo(
    () => zeilen().find((t) => t.id === aktiv()) ?? (frage().trim() ? zeilen()[0] : undefined),
  );
  const gewaehltIndex = createMemo(() => {
    const t = gewaehlt();
    return t ? zeilen().indexOf(t) : -1;
  });
  return { zeilen, gewaehlt, gewaehltIndex };
};

/** What the palette says: a failed source, the wait, the help or "no hits", and the count for a screen reader */
const createMeldungen = (
  daten: ReturnType<typeof createQuellen>,
  pruefung: ReturnType<typeof createAktionspruefung>,
  frage: () => string,
  zeilen: () => Treffer[],
) => {
  const [ansage, setAnsage] = createSignal("");
  const fehler = createMemo((): string => {
    const namen = [
      ...(daten.ausfall().apps ? [m.nav_apps(), m.nav_server()] : []),
      ...(daten.ausfall().kunden ? [m.nav_kunden()] : []),
      ...(pruefung.ausgefallen() ? [m.palette_gruppe_aktionen()] : []),
    ];
    const was = new Intl.ListFormat(getLocale(), { type: "conjunction" }).format(namen);
    return namen.length > 0 ? m.palette_fehler({ was }) : "";
  });

  const status = createMemo((): string => {
    const f = frage().trim();
    if (daten.wartend() > 0 && daten.spaet() >= 1)
      return daten.spaet() >= 2 ? m.palette_laedt_lang() : m.palette_laedt();
    if (!f) return m.palette_hilfe();
    const nichts = zeilen().length === 0 && daten.wartend() === 0 && !pruefung.ausstehend();
    return nichts ? m.palette_keine({ frage: f }) : "";
  });

  // The screen reader hears the count once the typing paused, not with every letter
  createEffect(
    () => ({ n: zeilen().length, f: frage().trim() }),
    ({ n, f }) => {
      if (!f || n === 0) {
        setAnsage("");
        return;
      }
      const t = setTimeout(
        () => setAnsage(n === 1 ? m.palette_treffer_einer() : m.palette_treffer({ n })),
        ANSAGE_MS,
      );
      return () => clearTimeout(t);
    },
  );
  return { fehler, status, ansage };
};

/** Choosing a hit and the keys of the field: arrows, Enter, Esc; `sperre` holds a second choice off while the first navigates */
const createWahl = (
  hilfen: PaletteHilfen,
  dialog: ReturnType<typeof createDialog>,
  treffer: ReturnType<typeof createTreffer>,
  setAktiv: (id: string) => void,
  sperre: { an: boolean },
) => {
  const { zeilen, gewaehlt, gewaehltIndex } = treffer;
  const waehlen = async (t: Treffer) => {
    if (sperre.an) return;
    sperre.an = true;
    // closed before the navigation: a dialog of the router (unsaved changes) never opens above it
    dialog.schliessen(false);
    const gelungen = await hilfen.navigieren(t.ziel);
    // an action's dialog takes the focus itself; a refused navigation leaves it where it was
    if (!gelungen) dialog.zurueckGeben();
    else if (!(t.ziel.art === "app" && t.ziel.aktion)) inhalt()?.focus();
  };

  const taste = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (e.key === "Escape" || e.key === "Enter") {
      e.preventDefault();
      const t = gewaehlt();
      if (e.key === "Escape") dialog.schliessen();
      else if (t && !e.repeat) void waehlen(t);
      return;
    }
    const weiter = SPRUNG[e.key];
    const i = weiter ? nextIndex(weiter, gewaehltIndex(), zeilen().length) : undefined;
    const t = i === undefined ? undefined : zeilen()[i];
    if (i === undefined || !t) return;
    e.preventDefault();
    setAktiv(t.id);
    hilfen.zeigen(i);
  };
  return { waehlen, taste };
};

export const createPalette = (hilfen: PaletteHilfen) => {
  const [frage, setFrage] = createSignal("");
  const [aktiv, setAktiv] = createSignal<string>();
  const daten = createQuellen();
  const pruefung = createAktionspruefung(() => daten.quellen().apps, frage, daten.inhaber);
  const gruppen = createMemo(() => suchen(daten.quellen(), frage(), pruefung.erlaubt()));
  const treffer = createTreffer(gruppen, frage, aktiv);
  const { zeilen, gewaehlt, gewaehltIndex } = treffer;
  const sperre = { an: false };
  const dialog = createDialog(
    () => {
      sperre.an = false;
      setFrage("");
      setAktiv(undefined);
      pruefung.zuruecksetzen();
      daten.starten();
    },
    () => {
      daten.beenden();
      setFrage("");
      // the typing's pending read of manifests and the running ones end with the palette
      pruefung.zuruecksetzen();
    },
  );
  const { waehlen, taste } = createWahl(hilfen, dialog, treffer, setAktiv, sperre);

  const { fehler, status, ansage } = createMeldungen(daten, pruefung, frage, zeilen);

  /** Ctrl+K or ⌘K: toggles, unless another dialog is open, which keeps the key to itself */
  const kuerzel = (e: KeyboardEvent) => {
    if (!kuerzelGedrueckt(e, istMac())) return;
    const fremd = document.querySelector("dialog[open]");
    if (fremd && !dialog.istDialog(fremd)) return;
    e.preventDefault();
    dialog.oeffnen();
  };

  /** A source or a manifest check is still being read: the list may still grow */
  const laedt = () => daten.wartend() > 0 || pruefung.ausstehend();

  return {
    laedt,
    gruppen,
    zeilen,
    gewaehlt,
    gewaehltIndex,
    status,
    ansage,
    fehler,
    taste,
    kuerzel,
    waehlen,
    waehlenMit: setAktiv,
    eingabe: (text: string) => {
      setFrage(text);
      setAktiv(undefined);
    },
    oeffnen: dialog.oeffnen,
    schliessen: dialog.schliessen,
    geschlossen: dialog.geschlossen,
    dialogRef: dialog.dialogRef,
    feldRef: dialog.feldRef,
    erneut: () => {
      daten.erneut();
      pruefung.erneut();
      // the line with the button goes away: the focus goes back to the field
      dialog.fokusInsFeld();
    },
  };
};
