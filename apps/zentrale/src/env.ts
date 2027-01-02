import { z } from "zod";
import type { Schluesselbund } from "./db/schluessel.ts";
import { type Schluessel, schluesselAus } from "./modules/geheim/verschluesseln.ts";

const HINWEIS = "32 random bytes in base64 (openssl rand -base64 32)";

/** A key variable: parsed to a key, with a message that names the variable and never its value */
const schluesselFeld = (name: string) =>
  z.string({ error: `${name} is missing: ${HINWEIS}` }).transform((wert, ctx): Schluessel => {
    const geparst = schluesselAus(wert.trim());
    if (geparst.ok) return geparst.schluessel;
    ctx.addIssue({ code: "custom", message: `${name} must be ${HINWEIS}` });
    return z.NEVER;
  });

/** An http(s) origin without a path, with a message that names the variable and what it is for */
const originFeld = (name: string, wozu: string) =>
  z.string({ error: `${name} is missing: ${wozu}` }).transform((wert, ctx) => {
    const geparst = URL.parse(wert.trim());
    if (
      geparst &&
      /^https?:$/.test(geparst.protocol) &&
      geparst.pathname === "/" &&
      !geparst.search
    )
      return geparst.origin;
    ctx.addIssue({ code: "custom", message: `${name} must be an http(s) origin without a path` });
    return z.NEVER;
  });

/**
 * Where the interface is reached, as people type it in the browser: Better Auth's origin and the
 * domain passkeys are bound to (rpID), so it has no default; the origin alone, no path
 */
const urlFeld = originFeld(
  "STEUERZENTRALE_URL",
  "where the interface is reached, e.g. https://zentrale.example.de",
);

/** The settings of the Zentrale from the environment; dev uses port 18300 (skill checks) */
const EnvSchema = z.object({
  STEUERZENTRALE_PORT: z.coerce.number().int().min(1).max(65535).default(8300),
  STEUERZENTRALE_HOST: z.string().min(1).default("127.0.0.1"),
  STEUERZENTRALE_DATA: z.string().min(1).default("data"),
  STEUERZENTRALE_URL: urlFeld,
  // The built interface (apps/web/dist); the image of the Zentrale sets it
  STEUERZENTRALE_WEB: z.string().min(1).optional(),
  STEUERZENTRALE_SECRET_KEY: schluesselFeld("STEUERZENTRALE_SECRET_KEY"),
  // The previous key, only while rotating (`steuerzentrale schluessel-rotieren`)
  STEUERZENTRALE_SECRET_KEY_ALT: schluesselFeld("STEUERZENTRALE_SECRET_KEY_ALT").optional(),
  // The check from outside; `aus` only where the hosts are made up (e2e)
  STEUERZENTRALE_AUSSEN_PRUEFUNG: z
    .enum(["an", "aus"], { error: "STEUERZENTRALE_AUSSEN_PRUEFUNG must be an or aus" })
    .default("an"),
});

/** `dataDir` holds the database `zentrale.db`; created on the first start */
export type Env = {
  port: number;
  host: string;
  dataDir: string;
  url: string;
  /** The built interface; unset: it is served elsewhere (Vite in development) */
  web: string | undefined;
  schluessel: Schluesselbund;
  /** Whether the Zentrale checks the services' public addresses */
  aussenPruefung: boolean;
};

export const parseEnv = (env: Record<string, string | undefined>): Env => {
  const parsed = EnvSchema.parse(env);
  const alt = parsed.STEUERZENTRALE_SECRET_KEY_ALT;
  return {
    port: parsed.STEUERZENTRALE_PORT,
    host: parsed.STEUERZENTRALE_HOST,
    dataDir: parsed.STEUERZENTRALE_DATA,
    url: parsed.STEUERZENTRALE_URL,
    web: parsed.STEUERZENTRALE_WEB,
    schluessel: { aktuell: parsed.STEUERZENTRALE_SECRET_KEY, alt: alt ? [alt] : [] },
    aussenPruefung: parsed.STEUERZENTRALE_AUSSEN_PRUEFUNG === "an",
  };
};
