import { APP_ZUSTAENDE, type InstanzMeldung, type ServerPruefung } from "@steuerzentrale/planung";
import { z } from "zod";
import { hostAusAdresse, PFAD_MAX, pfadGueltig } from "../dienste/adresse.ts";

/*
 * The report of a server (docs/meldung.md), version 1. Unknown fields are ignored, so a sender may
 * be newer than the Zentrale; a field that is there must have the right form.
 */

const zeitpunkt = z.iso
  .datetime({ offset: true })
  .transform((text) => Date.parse(text))
  .nullable()
  .default(null);

const instanz = z.object({
  name: z.string().trim().min(1).max(200),
  adresse: z
    .string()
    .max(300)
    .transform((text, ctx) => {
      const host = hostAusAdresse(text);
      if (host !== undefined) return host;
      ctx.addIssue({ code: "custom", message: "https://<host>" });
      return z.NEVER;
    }),
  pfad: z.string().max(PFAD_MAX).refine(pfadGueltig).default("/"),
  zustand: z.enum(APP_ZUSTAENDE),
  version: z.string().max(100).nullable().default(null),
  sicherungAm: zeitpunkt,
  speicherBytes: z.number().int().nonnegative().nullable().default(null),
  gesperrt: z.boolean().default(false),
});

const pruefung = z.object({
  name: z.string().trim().min(1).max(200),
  ok: z.boolean(),
  text: z.string().max(500).default(""),
});

const eindeutig = <T>(wert: (t: T) => string) => ({
  test: (liste: T[]) => new Set(liste.map(wert)).size === liste.length,
  error: "twice in the list",
});

const jeAdresse = eindeutig((i: { adresse: string }) => i.adresse);
const jeName = eindeutig((p: { name: string }) => p.name);

export const meldungSchema = z.object({
  schema: z.literal(1),
  instanzen: z.array(instanz).max(1000).refine(jeAdresse.test, { error: jeAdresse.error }),
  pruefungen: z.array(pruefung).max(100).refine(jeName.test, { error: jeName.error }).default([]),
});

/** As parsed and as kept in `quellen.meldung`; `adresse` is the host alone */
export type Meldung = {
  instanzen: (InstanzMeldung & { name: string; adresse: string; pfad: string })[];
  pruefungen: ServerPruefung[];
};

/** The report as stored, written by `meldungAnnehmen` alone */
export const gespeicherteMeldung = (text: string | null): Meldung | null =>
  text === null ? null : (JSON.parse(text) as Meldung);
