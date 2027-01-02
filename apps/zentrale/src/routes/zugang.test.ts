import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { darf, ROLLEN, type Rolle } from "../auth/rollen.ts";
import { type TestServer, testServer } from "../testhilfen/server.ts";
import { AUTH_PFADE, ROUTEN, type RoutenName } from "./zugang.ts";

/*
 * Every route checks its roles. The cases come from ROUTEN, the one list of all
 * routes: a route registered without an entry fails the first test, an entry fails in every role
 * whose answer does not match the list. Path parameters are filled with ids that exist nowhere, so
 * no request changes anything that another one needs.
 */
const NAMEN = Object.keys(ROUTEN) as RoutenName[];
const MIT_RECHT = NAMEN.filter((name) => ROUTEN[name].art === "recht");
/** The roles that reach a route; for a public one or the setup: every role; a server's report: none */
const rollenFuer = (name: RoutenName): readonly Rolle[] => {
  const zugang = ROUTEN[name];
  if (zugang.art === "quelle") return [];
  return zugang.art === "recht" ? ROLLEN.filter((rolle) => darf(rolle, zugang.recht)) : ROLLEN;
};
const ABGEWIESEN = [
  "nicht_angemeldet",
  "zweiter_faktor_fehlt",
  "kein_betreiber",
  "keine_berechtigung",
];

const anfrage = (name: RoutenName) => {
  const [methode = "GET", pfad = ""] = name.split(" ");
  const ohneKoerper = methode === "GET" || methode === "DELETE";
  return {
    pfad: pfad.replace(/:\w+/g, "gibt-es-nicht").replace("*", "get-session"),
    init: { method: methode, ...(ohneKoerper ? {} : { body: { rolle: "mitglied" } }) },
  };
};

type Person = Awaited<ReturnType<TestServer["eingeladen"]>>;
let server: TestServer;
const personen = {} as Record<Rolle, Pick<Person, "json">>;

beforeAll(async () => {
  server = testServer(afterAll);
  const inhaber = await server.inhaber();
  personen.inhaber = inhaber;
  personen.mitglied = await server.eingeladen(inhaber, "mitglied");
}, 60_000);

describe("the list of routes", () => {
  it("holds exactly the routes the app registers", () => {
    const registriert = new Set(
      server.app.routes
        .filter((route) => route.method !== "ALL")
        .map((route) => `${route.method} ${route.path}`),
    );
    expect([...registriert].sort()).toEqual([...NAMEN].sort());
  });

  it("gives every route that needs a right at least one role", () => {
    for (const name of MIT_RECHT) expect(rollenFuer(name).length, name).toBeGreaterThan(0);
  });
});

describe.each(MIT_RECHT)("%s", (name) => {
  const erlaubt = rollenFuer(name);

  it.each(ROLLEN)("as %s answers by the list", async (rolle) => {
    const { pfad, init } = anfrage(name);
    const { status, daten } = await personen[rolle].json(pfad, init);
    const fehler = (daten as { fehler?: string } | null)?.fehler;
    if (erlaubt.includes(rolle)) {
      expect(ABGEWIESEN, `${rolle}: ${status} ${fehler}`).not.toContain(fehler);
      expect(status, rolle).not.toBe(401);
    } else expect({ status, fehler }).toEqual({ status: 403, fehler: "keine_berechtigung" });
  });

  it("refuses a request without a session", async () => {
    const { pfad, init } = anfrage(name);
    const { status } = await server.browser().json(pfad, init);
    expect(status).toBe(401);
  });
});

describe("a member", () => {
  it.each(NAMEN.filter((name) => ROUTEN[name].art === "recht" && !name.startsWith("GET ")))(
    "is refused %s",
    async (name) => {
      const { pfad, init } = anfrage(name);
      const { status, daten } = await personen.mitglied.json(pfad, init);
      expect({ status, daten }).toEqual({ status: 403, daten: { fehler: "keine_berechtigung" } });
    },
  );

  it("reads every GET route but the open invitations", () => {
    for (const name of NAMEN.filter((n) => ROUTEN[n].art === "recht" && n.startsWith("GET ")))
      expect(rollenFuer(name).includes("mitglied"), name).toBe(name !== "GET /api/v1/einladungen");
  });
});

/*
 * docs/sicherheit.md: a page of another origin in the member's browser, e.g. an app under the
 * same domain, sends the session cookie along (SameSite=Lax only stops other sites) and can POST
 * text/plain without a preflight; a write needs the interface's own Origin
 */
const SCHREIBEND = NAMEN.filter((name) => ROUTEN[name].art === "recht" && !name.startsWith("GET "));

describe("a write from a page of another origin", () => {
  it.each(SCHREIBEND)("%s is refused, with the member's session", async (name) => {
    const { pfad, init } = anfrage(name);
    for (const origin of ["https://app.kunde.example", "null"]) {
      const { status, daten } = await personen.inhaber.json(pfad, {
        ...init,
        headers: { origin, "content-type": "text/plain;charset=UTF-8" },
      });
      expect({ origin, status, daten }).toEqual({
        origin,
        status: 403,
        daten: { fehler: "fremder_ursprung" },
      });
    }
  });

  it("attack: refuses Sec-Fetch-Site same-site/cross-site and foreign Referer without Origin", async () => {
    const { pfad, init } = anfrage("POST /api/v1/dienste");
    for (const headers of [
      { "sec-fetch-site": "same-site" },
      { "sec-fetch-site": "cross-site" },
      { origin: "", referer: "https://app.kunde.example/form" },
    ]) {
      const { status, daten } = await personen.inhaber.json(pfad, { ...init, headers });
      expect({ headers, status, daten }).toEqual({
        headers,
        status: 403,
        daten: { fehler: "fremder_ursprung" },
      });
    }
  });
});

/** A valid body of each write that takes one; the others take none */
const DIENST = { name: "Wiki", adresse: "https://wiki.example.org", pfad: "/" };
const GUELTIG: Partial<Record<RoutenName, object>> = {
  "PATCH /api/v1/mitglieder/:nutzerId": { rolle: "mitglied" },
  "POST /api/v1/einladungen": { rolle: "mitglied" },
  "POST /api/v1/dienste": DIENST,
  "PUT /api/v1/dienste/:dienstId": DIENST,
  "POST /api/v1/quellen": { name: "Server 1" },
  "PUT /api/v1/benachrichtigungen": { smtp: null, ruhezeit: null },
  "POST /api/v1/benachrichtigungen/empfaenger": {
    art: "mail",
    adresse: "a@example.org",
    abSchwere: "warn",
  },
};

describe("the input of a write", () => {
  it.each(SCHREIBEND)("%s is refused for one field it does not know", async (name) => {
    const { pfad, init } = anfrage(name);
    const body = GUELTIG[name] ?? {};
    const gueltig = await personen.inhaber.json(pfad, { ...init, body });
    expect(gueltig.status).not.toBe(400);
    const { status, daten } = await personen.inhaber.json(pfad, {
      ...init,
      body: { ...body, gibt_es_nicht: true },
    });
    expect({ status, daten }).toEqual({ status: 400, daten: { fehler: "ungueltig" } });
  });

  it("is checked without a session too: valid but for one field it does not know", async () => {
    const einladung = await personen.inhaber.json("/api/v1/einladungen", {
      body: { rolle: "mitglied" },
    });
    const token = (einladung.daten as { link: string }).link.split("#")[1];
    const konto = { name: "Nora Neu", email: "nora@betreiber.test" };
    const status = async (pfad: string, body: object) =>
      (await server.browser().json(pfad, { body })).status;
    const fremd = { gibt_es_nicht: true };
    const ansehen = "/api/v1/einladung/ansehen";
    expect(await status(ansehen, { token })).toBe(200);
    expect(await status(ansehen, { token, ...fremd })).toBe(404);
    expect(await status("/api/v1/einladung/annehmen", { ...konto, token, ...fremd })).toBe(400);
    const inhaber = { ...konto, code: "falsch", betreiber: "Zweiter" };
    expect(await status("/api/v1/erster-inhaber", inhaber)).toBe(409);
    expect(await status("/api/v1/erster-inhaber", { ...inhaber, ...fremd })).toBe(400);
  });
});

describe("the public routes", () => {
  it.each(NAMEN.filter((name) => ROUTEN[name].art === "oeffentlich"))(
    "%s answers without a session",
    async (name) => {
      const { pfad, init } = anfrage(name);
      const antwort = await server.browser().anfrage(pfad, init);
      expect(antwort.status).not.toBe(401);
      // Hono's own 404 is plain text; a route answers JSON (an unknown token: 404 too)
      expect(antwort.headers.get("content-type")).toMatch(/^application\/json/);
    },
  );
});

describe("a server's report", () => {
  it("is refused without a token, with a wrong one, and with a person's session", async () => {
    const { pfad, init } = anfrage("POST /api/v1/meldung");
    const abgelehnt = { status: 401, daten: { fehler: "kein_token" } };
    expect(await server.browser().json(pfad, init)).toEqual(abgelehnt);
    const falsch = { ...init, headers: { authorization: `Bearer ${"x".repeat(43)}` } };
    expect(await server.browser().json(pfad, falsch)).toEqual(abgelehnt);
    for (const rolle of ROLLEN)
      expect(await personen[rolle].json(pfad, init), rolle).toEqual(abgelehnt);
  });

  it("is all its token opens", async () => {
    const { daten } = await personen.inhaber.json("/api/v1/quellen", { body: { name: "S" } });
    const headers = { authorization: `Bearer ${(daten as { token: string }).token}` };
    for (const name of MIT_RECHT) {
      const { pfad, init } = anfrage(name);
      expect((await server.browser().json(pfad, { ...init, headers })).status, name).toBe(401);
    }
  });
});

describe("Better Auth's paths", () => {
  it.each(Object.keys(AUTH_PFADE))("%s is reachable", async (eintrag) => {
    const [methode = "GET", pfad = ""] = eintrag.split(" ");
    const antwort = await server.browser().anfrage(`/api/auth${pfad}`, {
      method: methode,
      ...(methode === "POST" ? { body: {} } : {}),
    });
    expect(antwort.status).not.toBe(404);
  });

  it("needs a session where the list says so", async () => {
    for (const [eintrag, art] of Object.entries(AUTH_PFADE)) {
      if (art !== "sitzung" || eintrag === "GET /get-session") continue;
      const [methode = "GET", pfad = ""] = eintrag.split(" ");
      const antwort = await server.browser().anfrage(`/api/auth${pfad}`, {
        method: methode,
        ...(methode === "POST" ? { body: {} } : {}),
      });
      // Better Auth checks the body before the session: an empty one may end there first
      expect([400, 401], eintrag).toContain(antwort.status);
    }
  });
});

/*
 * What was removed stays removed. Each path answers 404 to a member
 * with a session, in every role, and is in no entry of ROUTEN.
 */
const ENTFERNT: [string, string][] = [
  // The services per customer and month, also as CSV
  ["GET", "/api/v1/leistungen"],
  ["GET", "/api/v1/leistungen?monat=2026-11&format=csv"],
  // The support accesses
  ["GET", "/api/v1/support-zugaenge"],
  ["POST", "/api/v1/support-zugaenge"],
  ["POST", "/api/v1/support-zugaenge/gibt-es-nicht/beenden"],
  // The Betriebsart
  ["PUT", "/api/v1/betriebsart"],
  // the agents and everything the Zentrale did to servers
  ["POST", "/api/v1/agent/beitreten"],
  ["GET", "/api/v1/agent/verbindung"],
  ["GET", "/install.sh"],
  ["GET", "/api/v1/server"],
  ["POST", "/api/v1/server"],
  ["GET", "/api/v1/kunden"],
  ["GET", "/api/v1/installationen"],
  ["POST", "/api/v1/installationen"],
  ["GET", "/api/v1/manifeste"],
  ["GET", "/api/v1/auftraege"],
];

describe("removed routes", () => {
  it.each(ENTFERNT)("%s %s answers 404", async (method, pfad) => {
    for (const rolle of ROLLEN)
      expect((await personen[rolle].json(pfad, { method })).status, rolle).toBe(404);
    const ohneAbfrage = (pfad.split("?")[0] ?? "").replace("gibt-es-nicht", ":zugangId");
    expect(NAMEN.some((name) => name.endsWith(` ${ohneAbfrage}`))).toBe(false);
  });
});
