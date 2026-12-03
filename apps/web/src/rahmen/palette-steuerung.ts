/*
 * What the palette shares with its two triggers and the key: whether the shortcut is meant, and the
 * one function the palette registers to open itself. No signal: the palette is one element.
 */

/** ⌘ on a Mac ("macOS" in Chromium, "MacIntel" in others), an iPhone and an iPad, Ctrl elsewhere */
export const istMac = (): boolean => {
  const n = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad/i.test(n.userAgentData?.platform || n.platform || "");
};

/** ⌘K on a Mac, Ctrl+K elsewhere; not on Mac Ctrl+K, which deletes the line in a field */
export const kuerzelGedrueckt = (e: KeyboardEvent, mac: boolean): boolean =>
  e.key?.toLowerCase() === "k" &&
  !e.altKey &&
  !e.shiftKey &&
  !e.isComposing &&
  !e.repeat &&
  (mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey);

let oeffnen: (() => void) | undefined;

/** The palette registers its way to open itself; the returned function takes it back */
export const paletteBinden = (f: () => void): (() => void) => {
  oeffnen = f;
  return () => {
    if (oeffnen === f) oeffnen = undefined;
  };
};

/** Opens the palette, in the same event as the click: iOS shows the keyboard only then */
export const paletteOeffnen = (): void => oeffnen?.();
