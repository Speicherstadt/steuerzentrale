import { z } from "zod";
import { betreiber } from "../db/schema.ts";
import {
  einrichtungOffen,
  einrichtungscodeEinloesen,
} from "../modules/anmeldung/einrichtungscode.ts";
import { schreiben } from "../modules/audit/index.ts";
import { betreiberAnlegen, mitgliedEintragen } from "../modules/mitglieder/index.ts";
import { eingabe, type RoutenDeps, sitzungUebernehmen } from "./deps.ts";
import { kontoSchema } from "./konto-schema.ts";
import type { Registrar } from "./zugang.ts";

const ersterInhaberSchema = kontoSchema
  .extend({ code: z.string().min(1).max(256), betreiber: z.string().trim().min(1).max(100) })
  .strict();
export type ErsterInhaberEingabe = z.input<typeof ersterInhaberSchema>;

type Inhaber = { betreiber: string; name: string; email: string; passwort?: string | undefined };

/** Whether the setup is open */
export type ErsterInhaberAntwort = { offen: boolean };

/** The Zentrale has exactly one operator; a second is never made */
const betreiberVorhanden = (deps: RoutenDeps): boolean =>
  deps.db.select({ id: betreiber.betreiberId }).from(betreiber).limit(1).get() !== undefined;

/**
 * The one operator with its organization and first owner, signed in: Better Auth makes account,
 * organization and membership, `schreiben` the operator row and the mirror of the membership.
 */
export const betreiberEinrichten = async (
  deps: RoutenDeps,
  betreiberId: string,
  angaben: Inhaber,
) => {
  if (betreiberVorhanden(deps)) return { ok: false as const, grund: "betreiber_vorhanden" };
  const konto = await deps.auth.kontoAnlegen({
    email: angaben.email,
    name: angaben.name,
    ...(angaben.passwort === undefined ? {} : { passwort: angaben.passwort }),
    betreiberId,
    betreiberName: angaben.betreiber,
    rolle: "inhaber",
  });
  if (!konto.ok) return konto;
  const jetzt = deps.now();
  const kontext = { betreiberId, akteur: konto.nutzerId, jetzt, grund: "Erster Inhaber" };
  schreiben(deps.schreibDb, kontext, "betreiber.anlegen", (s) => {
    betreiberAnlegen(s, betreiberId, angaben.betreiber, jetzt);
    mitgliedEintragen(s, { betreiberId, nutzerId: konto.nutzerId, rolle: "inhaber" }, jetzt);
  });
  return konto;
};

/**
 * The first owner (docs/anmeldung.md): with the setup code from the log,
 * the operator and its owner are made at once. GET tells the interface whether the setup is open.
 */
export const ersterInhaberRouten = (route: Registrar, deps: RoutenDeps): void => {
  route("GET /api/v1/erster-inhaber", (c) =>
    c.json({ offen: einrichtungOffen(deps.db) } satisfies ErsterInhaberAntwort),
  );

  route("POST /api/v1/erster-inhaber", async (c) => {
    const angaben = await eingabe(c, ersterInhaberSchema);
    if (!angaben) return c.json({ fehler: "ungueltig" }, 400);
    if (!einrichtungOffen(deps.db)) return c.json({ fehler: "abgeschlossen" }, 409);
    // checked before the code is used up, like the address below
    if (betreiberVorhanden(deps)) return c.json({ fehler: "betreiber_vorhanden" }, 409);
    // checked before the code is used up, so a taken address does not cost the code
    if (await deps.auth.emailVergeben(angaben.email))
      return c.json({ fehler: "email_vergeben" }, 409);
    const eingeloest = einrichtungscodeEinloesen(deps.db, deps.schreibDb, angaben.code, deps.now());
    if (!eingeloest.ok)
      return eingeloest.grund === "abgeschlossen"
        ? c.json({ fehler: "abgeschlossen" }, 409)
        : c.json({ fehler: "code_ungueltig" }, 403);
    const konto = await betreiberEinrichten(deps, eingeloest.betreiberId, angaben);
    if (!konto.ok) return c.json({ fehler: konto.grund }, 409);
    sitzungUebernehmen(c, konto.headers);
    return c.json({ betreiberId: eingeloest.betreiberId, nutzerId: konto.nutzerId }, 201);
  });
};
