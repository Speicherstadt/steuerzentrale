import { m } from "@steuerzentrale/ui";
import { useBlocker } from "@tanstack/solid-router";
import { createEffect, createMemo, createSignal, flush, untrack } from "solid-js";

/*
 * The save state of a form (DESIGN.md, "Speicherstand"): what the form shows against what was
 * saved, the save itself with its 400 ms rule, and the question before the person leaves with
 * unsaved changes (the router's blocker; the tab's own `beforeChange` for the apps' tabs).
 * The markup is in speicherleiste.tsx.
 */

/** A form's fields as text, trimmed; an empty field is left out (what a save would send) */
export const werteVon = (formular: HTMLFormElement): Record<string, string> =>
  Object.fromEntries(
    [...new FormData(formular).entries()]
      .map(([name, wert]) => [name, String(wert).trim()] as const)
      .filter(([, wert]) => wert !== ""),
  );

/** Writes the saved fields back (a field not in `basis` was empty); `reset()` would use the empty `defaultValue` */
export const zuruecksetzen = (formular: HTMLFormElement, basis: Record<string, string>) => {
  for (const el of formular.elements) {
    if (
      !(
        el instanceof HTMLInputElement ||
        el instanceof HTMLSelectElement ||
        el instanceof HTMLTextAreaElement
      )
    )
      continue;
    if (!el.name) continue;
    if (el instanceof HTMLInputElement && el.type === "checkbox")
      el.checked = Object.hasOwn(basis, el.name);
    else el.value = basis[el.name] ?? "";
  }
};

export type Speicherzustand = "gespeichert" | "ungespeichert" | "speichert" | "fehlgeschlagen";
export type Speicher = ReturnType<typeof createSpeicher>;

/**
 * The question before leaving (a page change, closing the tab, a held action such as the app tab)
 * with unsaved changes. While it saves, a page change is refused, not asked: "Verwerfen" would
 * leave while the request still runs, and its failure would show nowhere
 */
const createFrage = (geaendert: () => boolean, laeuft: () => boolean) => {
  const [spaeter, setSpaeter] = createSignal<(() => void) | undefined>(); // a held action
  const sperre = useBlocker({
    shouldBlockFn: () => geaendert() || laeuft(),
    enableBeforeUnload: () => geaendert(),
    withResolver: true,
  });
  createEffect(
    () => sperre().status === "blocked" && laeuft(),
    (abgelehnt) => {
      if (abgelehnt) untrack(() => sperre().reset?.());
    },
  );
  return {
    offen: () => (sperre().status === "blocked" && !laeuft()) || spaeter() !== undefined,
    bleiben: () => {
      untrack(() => sperre().reset?.()); // the dialog's `close` event can come from inside an effect
      setSpaeter(undefined);
    },
    /** Not changed: true, go on. Else holds `aktion`, opens the question and returns false */
    fragen: (aktion: () => void) => {
      if (laeuft()) return false; // the tabs share one form's state: no change while it saves
      if (!geaendert()) return true;
      setSpaeter(() => aktion);
      return false;
    },
    /** "Verwerfen": `vorher` brings the form back to the saved state, then the way on is free */
    gehen: (vorher: () => void) => {
      const aktion = spaeter();
      setSpaeter(undefined);
      vorher();
      sperre().proceed?.();
      aktion?.();
    },
  };
};

const zustandVon = (speichert: boolean, fehlgeschlagen: boolean, geaendert: boolean) =>
  speichert
    ? "speichert"
    : fehlgeschlagen
      ? "fehlgeschlagen"
      : geaendert
        ? "ungespeichert"
        : "gespeichert";

/**
 * Only back from nowhere: a focus set elsewhere meanwhile stays. While it saves the focus is on the
 * body when it was in the inert fields (the Speichern button keeps its own)
 */
const fokusZurueck = (aktiv: Element | null) => {
  const jetzt = document.activeElement;
  if (aktiv instanceof HTMLElement && aktiv.isConnected && (!jetzt || jetzt === document.body))
    aktiv.focus();
};

/** Within a component under the router: `useBlocker` needs it */
export const createSpeicher = () => {
  const [geaendert, setGeaendert] = createSignal(false);
  const [laeuft, setLaeuft] = createSignal(false);
  const [zeigt, setZeigt] = createSignal(false); // "Speichert …" shows only after 400 ms
  const [fehler, setFehler] = createSignal("");
  let formular: HTMLFormElement | undefined;
  let basis: Record<string, string> = {};
  const gleich = () =>
    JSON.stringify(werteVon(formular as HTMLFormElement)) === JSON.stringify(basis);
  const pruefen = () => {
    if (formular) setGeaendert(!gleich());
  };
  const merken = () => {
    if (!formular) return;
    basis = werteVon(formular);
    setGeaendert(false);
    setFehler("");
  };
  const zustand = createMemo<Speicherzustand>(() =>
    zustandVon(laeuft() && zeigt(), fehler() !== "", geaendert()),
  );
  const frage = createFrage(geaendert, laeuft);
  // While it saves, the form's fields are inert (speicherleiste.tsx): what is typed meanwhile
  // would count as saved after `merken()`, though it was never sent
  const speichern = async (tun: () => Promise<string>) => {
    if (laeuft()) return; // a second click or Enter while the first still runs
    setLaeuft(true);
    setFehler("");
    const aktiv = document.activeElement; // an inert field loses the focus; it goes back after
    const zeitgeber = setTimeout(() => setZeigt(true), 400); // under 400 ms nothing flickers
    try {
      const grund = await tun();
      if (grund) setFehler(grund);
      else merken();
    } catch {
      setFehler(m.fehler_unbekannt()); // a throw is a failed save, not a rejection nobody sees
    } finally {
      clearTimeout(zeitgeber);
      setZeigt(false);
      setLaeuft(false); // a throw must not leave the button disabled for good
      flush();
      fokusZurueck(aktiv);
    }
  };
  return {
    zustand,
    geaendert,
    laeuft,
    fehler,
    pruefen,
    merken,
    /**
     * Saved data came in: it is the new saved state, unless unsaved input would be lost. Not while
     * it saves: `speichern` takes the state itself once the answer is in
     */
    neueDaten: () => untrack(() => (!geaendert() && !laeuft() ? merken() : undefined)),
    speichern,
    bleiben: frage.bleiben,
    binden: (el: HTMLFormElement) => {
      formular = el;
    },
    verwerfen: () => {
      if (!formular) return;
      zuruecksetzen(formular, basis);
      setFehler("");
      pruefen();
      formular.querySelector<HTMLElement>("input, select, textarea")?.focus(); // the button greys out
    },
    erneut: () => formular?.requestSubmit(),
    offen: frage.offen,
    fragen: frage.fragen,
    gehen: () =>
      frage.gehen(() => {
        // the way on can fail or leave the form standing: it then shows the saved state, no error
        if (formular) zuruecksetzen(formular, basis);
        setFehler("");
        setGeaendert(false);
      }),
  };
};
