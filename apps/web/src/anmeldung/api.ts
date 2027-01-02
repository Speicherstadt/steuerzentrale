import { sitzungVerwerfen } from "./gemerkt.ts";

/**
 * Calls of the Zentrale's API under the interface's own origin (Vite passes /api on). Errors come
 * back as values (docs/entwicklung.md): status 0 means no answer at all. After Speicherstadt/soll,
 * apps/web/src/api.ts.
 */

export type Fehlschlag = {
  ok: false;
  status: number;
  fehler: string;
  /** Why a test message did not arrive */
  detail?: string;
};

export type Antwort<T> = { ok: true; status: number; daten: T } | Fehlschlag;

type Fehlerkoerper = { fehler?: string; code?: string; detail?: unknown };

const fehlschlag = (status: number, inhalt: Fehlerkoerper): Fehlschlag => ({
  ok: false,
  status,
  fehler: inhalt.fehler ?? inhalt.code ?? "unbekannt",
  ...(typeof inhalt.detail === "string" ? { detail: inhalt.detail } : {}),
});

type Anfrage = { method?: string; body?: unknown };

/** Without a look at the session; pages use `api` */
export const anfragen = async <T>(pfad: string, init: Anfrage = {}): Promise<Antwort<T>> => {
  let antwort: Response;
  try {
    antwort = await fetch(pfad, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      credentials: "same-origin",
      headers: init.body === undefined ? {} : { "content-type": "application/json" },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
  } catch {
    return { ok: false, status: 0, fehler: "netz" };
  }
  const text = await antwort.text().catch(() => "");
  let daten: unknown = null;
  try {
    daten = text ? JSON.parse(text) : null;
  } catch {
    return { ok: false, status: antwort.ok ? 0 : antwort.status, fehler: "netz" };
  }
  if (antwort.ok) return { ok: true, status: antwort.status, daten: daten as T };
  return fehlschlag(antwort.status, (daten as Fehlerkoerper | null) ?? {});
};

/** Sign-in, second factor, sign-out, invitation, first owner: they start, change or end a session */
const AENDERT_SITZUNG = /^\/api\/(auth|v1\/einladung|v1\/erster-inhaber)(\/|$)/;

/**
 * What was known about the session ends with every answer to such a request, also a failed one: the
 * Zentrale may have acted on it all the same. It ends too when any request is refused for the session.
 */
export const api = async <T>(pfad: string, init?: Anfrage): Promise<Antwort<T>> => {
  const antwort = await anfragen<T>(pfad, init);
  const abgelehnt =
    !antwort.ok && (antwort.status === 401 || antwort.fehler === "zweiter_faktor_fehlt");
  if (abgelehnt || AENDERT_SITZUNG.test(pfad)) sitzungVerwerfen();
  return antwort;
};
