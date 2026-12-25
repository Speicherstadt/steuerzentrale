import type { Context } from "hono";
import { z } from "zod";
import { befundeLesen, type OffenerBefund } from "../modules/befunde/index.ts";
import { hostAusAdresse, PFAD_MAX, pfadGueltig } from "../modules/dienste/adresse.ts";
import { dienstAendern, dienstAnlegen, type Ergebnis } from "../modules/dienste/index.ts";
import {
  type Dienst,
  diensteListe,
  dienstZeileLesen,
  verfuegbarkeitLesen,
} from "../modules/dienste/lesen.ts";
import {
  meldungAnnehmen,
  quelleAnlegen,
  quelleEntfernen,
  quelleZumToken,
  tokenErneuern,
} from "../modules/quellen/index.ts";
import { alsQuelle, type Quelle, quellenZeilen } from "../modules/quellen/lesen.ts";
import { meldungSchema } from "../modules/quellen/meldung.ts";
import { eingabe, ohneAngaben, type RoutenDeps } from "./deps.ts";
import type { Anfrage, Registrar } from "./zugang.ts";

/*
 * What the Zentrale shows and where it comes from: one answer with findings, services and reporting
 * servers for the whole interface, services entered by hand, the servers with their tokens (each
 * shown once) and the one way in for a server, its report.
 */

const name = z.string().trim().min(1).max(200);

const angabenSchema = z
  .object({
    name,
    adresse: z
      .string()
      .max(300)
      .refine((a) => hostAusAdresse(a) !== undefined),
    pfad: z.string().max(PFAD_MAX).refine(pfadGueltig).default("/"),
  })
  .strict()
  .transform((a) => ({ name: a.name, host: hostAusAdresse(a.adresse) ?? "", pfad: a.pfad }));

/** What the owner enters about a service; the address only as `https://<host>` */
export type DienstAngaben = z.input<typeof angabenSchema>;

const quelleSchema = z.object({ name }).strict();
export type QuelleEingabe = z.input<typeof quelleSchema>;

export type UebersichtAntwort = {
  befunde: OffenerBefund[];
  dienste: Dienst[];
  quellen: Quelle[];
};
/** The last months, newest first */
export type VerfuegbarkeitAntwort = { monate: ReturnType<typeof verfuegbarkeitLesen> };
export type DienstAntwort = { id: string };
/** A server's token, shown once */
export type TokenAntwort = { id: string; token: string };

const STATUS = { kein_dienst: 404, gemeldet: 409 } as const;

const antwort = (c: Context<Anfrage>, e: Ergebnis, status: 200 | 201 = 200) =>
  e.ok
    ? c.json({ id: e.dienstId } satisfies DienstAntwort, status)
    : c.json({ fehler: e.grund }, STATUS[e.grund]);

const ungueltig = (c: Context<Anfrage>) => c.json({ fehler: "ungueltig" }, 400);
const keineQuelle = (c: Context<Anfrage>) => c.json({ fehler: "keine_quelle" }, 404);

/** Reports are due every five minutes; each may write to the audit log, which is never cleared */
const MELDUNG_ABSTAND_MS = 60_000;

/** The report of a server; what is wrong with a refused one is named, for whoever writes the sender */
const meldungRoute = (route: Registrar, deps: RoutenDeps) =>
  route("POST /api/v1/meldung", async (c) => {
    const roh: unknown = await c.req.json().catch(() => undefined);
    const m = meldungSchema.safeParse(roh);
    if (!m.success) {
      const stellen = m.error.issues.slice(0, 10).map((i) => `${i.path.join(".")}: ${i.message}`);
      return c.json({ fehler: "ungueltig", stellen }, 400);
    }
    // removed or its token renewed while the body was on its way
    const q = quelleZumToken(deps.db, c.req.header("authorization")?.slice(7) ?? "", deps.now());
    if (!q) return c.json({ fehler: "kein_token" }, 401);
    // negative when the clock was set back: then the report counts
    const abstand = deps.now() - (q.gemeldetAm ?? 0);
    if (abstand >= 0 && abstand < MELDUNG_ABSTAND_MS) return c.json({ fehler: "zu_oft" }, 429);
    meldungAnnehmen(deps.db, deps.schreibDb, q, m.data, deps.now(), deps.laeuftSeit);
    return c.body(null, 204);
  });

export const dienstRouten = (route: Registrar, deps: RoutenDeps): void => {
  const { db, schreibDb } = deps;
  const kontext = (c: Context<Anfrage>, grund: string) => ({
    betreiberId: c.get("betreiberId"),
    akteur: c.get("nutzerId"),
    jetzt: deps.now(),
    grund,
  });
  const dienstId = (c: Context<Anfrage>) => c.req.param("dienstId") ?? "";
  const quelleId = (c: Context<Anfrage>) => c.req.param("quelleId") ?? "";

  route("GET /api/v1/uebersicht", (c) => {
    const betreiberId = c.get("betreiberId");
    const jetzt = deps.now();
    return c.json({
      befunde: befundeLesen(db, betreiberId),
      dienste: diensteListe(db, betreiberId, jetzt),
      quellen: quellenZeilen(db, betreiberId).map((q) => alsQuelle(q, deps.laeuftSeit, jetzt)),
    } satisfies UebersichtAntwort);
  });
  route("GET /api/v1/dienste/:dienstId/verfuegbarkeit", (c) => {
    const betreiberId = c.get("betreiberId");
    return dienstZeileLesen(db, betreiberId, dienstId(c))
      ? c.json({
          monate: verfuegbarkeitLesen(db, betreiberId, dienstId(c), deps.now()),
        } satisfies VerfuegbarkeitAntwort)
      : c.json({ fehler: "kein_dienst" }, 404);
  });

  route("POST /api/v1/dienste", async (c) => {
    const daten = await eingabe(c, angabenSchema);
    if (!daten) return ungueltig(c);
    return antwort(c, dienstAnlegen(schreibDb, kontext(c, "Dienst angelegt"), daten), 201);
  });
  route("PUT /api/v1/dienste/:dienstId", async (c) => {
    const daten = await eingabe(c, angabenSchema);
    if (!daten) return ungueltig(c);
    const k = kontext(c, "Dienst geändert");
    return antwort(c, dienstAendern(db, schreibDb, k, dienstId(c), daten));
  });
  route("DELETE /api/v1/dienste/:dienstId", async (c) => {
    if (!(await eingabe(c, ohneAngaben))) return ungueltig(c);
    const k = kontext(c, "Dienst entfernt");
    return antwort(c, dienstAendern(db, schreibDb, k, dienstId(c), null));
  });

  route("POST /api/v1/quellen", async (c) => {
    const daten = await eingabe(c, quelleSchema);
    if (!daten) return ungueltig(c);
    const q = quelleAnlegen(schreibDb, kontext(c, "Server angelegt"), daten.name);
    return c.json({ id: q.quelleId, token: q.token } satisfies TokenAntwort, 201);
  });
  route("POST /api/v1/quellen/:quelleId/token", async (c) => {
    if (!(await eingabe(c, ohneAngaben))) return ungueltig(c);
    const token = tokenErneuern(db, schreibDb, kontext(c, "Token erneuert"), quelleId(c));
    return token === undefined
      ? keineQuelle(c)
      : c.json({ id: quelleId(c), token } satisfies TokenAntwort);
  });
  route("DELETE /api/v1/quellen/:quelleId", async (c) => {
    if (!(await eingabe(c, ohneAngaben))) return ungueltig(c);
    return quelleEntfernen(db, schreibDb, kontext(c, "Server entfernt"), quelleId(c))
      ? c.body(null, 204)
      : keineQuelle(c);
  });
  meldungRoute(route, deps);
};
