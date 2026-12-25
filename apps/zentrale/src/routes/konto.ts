import { eq } from "drizzle-orm";
import type { Rolle } from "../auth/rollen.ts";
import { user } from "../db/auth-schema.ts";
import { faktorenVon, zweiterFaktorVorhanden } from "../modules/anmeldung/faktoren.ts";
import { betreiberLesen } from "../modules/mitglieder/index.ts";
import type { RoutenDeps } from "./deps.ts";
import type { Registrar } from "./zugang.ts";

/** Which factors the account has and whether it may go on */
const einrichtungAntwort = (deps: RoutenDeps, nutzerId: string) => {
  const faktoren = faktorenVon(deps.db, nutzerId);
  return { ...faktoren, zweiterFaktor: zweiterFaktorVorhanden(faktoren) };
};
export type EinrichtungAntwort = ReturnType<typeof einrichtungAntwort>;

const ichAntwort = (deps: RoutenDeps, nutzerId: string, betreiberId: string, rolle: Rolle) => {
  const konto = deps.db
    .select({ name: user.name, email: user.email })
    .from(user)
    .where(eq(user.id, nutzerId))
    .get();
  // the sidebar names how one signs in: a passkey where there is one, else TOTP
  const faktor: "passkey" | "totp" =
    faktorenVon(deps.db, nutzerId).passkeys > 0 ? "passkey" : "totp";
  return {
    nutzerId,
    name: konto?.name ?? "",
    email: konto?.email ?? "",
    rolle,
    faktor,
    betreiber: { betreiberId, name: betreiberLesen(deps.db, betreiberId)?.name ?? "" },
  };
};
export type IchAntwort = ReturnType<typeof ichAntwort>;

/**
 * The signed-in account: `/einrichtung` says which factors it has and whether it may go on (any
 * session reaches it); `/ich` names account, operator and role once it has its second factor
 */
export const kontoRouten = (route: Registrar, deps: RoutenDeps): void => {
  route("GET /api/v1/einrichtung", (c) => c.json(einrichtungAntwort(deps, c.get("nutzerId"))));

  route("GET /api/v1/ich", (c) =>
    c.json(ichAntwort(deps, c.get("nutzerId"), c.get("betreiberId"), c.get("rolle"))),
  );
};
