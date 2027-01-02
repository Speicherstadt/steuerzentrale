import { getLocale, m } from "@steuerzentrale/ui";

/** Numbers with the decimal mark of the interface language and a unit (DESIGN.md, "Sprache") */

const sprache = () => (getLocale() === "de" ? "de-DE" : "en-GB");

export const zahl = (wert: number, stellen = 0) =>
  new Intl.NumberFormat(sprache(), {
    minimumFractionDigits: stellen,
    maximumFractionDigits: stellen,
  }).format(wert);

export const gb = (wert: number): string => m.einheit_gb({ wert: zahl(wert, 1) });

/** Bytes in GB of 1024³ */
export const gbAusBytes = (bytes: number): string => gb(bytes / 1024 ** 3);

export const prozent = (wert: number, stellen = 0): string =>
  m.einheit_prozent({ wert: zahl(wert, stellen) });
