import { type Context, Hono } from "hono";
import { type Auth, CLIENT_HEADER } from "./auth/auth.ts";
import type { Db, SchreibDb } from "./db/oeffnen.ts";
import { betreiber } from "./db/schema.ts";
import type { Schluesselbund } from "./db/schluessel.ts";
import { formatRequestLog, type LogSink, redactUrl } from "./log.ts";
import { clientAdresse } from "./modules/anmeldung/adresse.ts";
import type { Versand } from "./modules/benachrichtigung/index.ts";
import { webDatei } from "./modules/web/index.ts";
import { benachrichtigungRouten } from "./routes/benachrichtigungen.ts";
import { betriebRouten } from "./routes/betrieb.ts";
import { dienstRouten } from "./routes/dienste.ts";
import { einladungRouten } from "./routes/einladungen.ts";
import { ersterInhaberRouten } from "./routes/erster-inhaber.ts";
import { kontoRouten } from "./routes/konto.ts";
import { mitgliederRouten } from "./routes/mitglieder.ts";
import {
  type Anfrage,
  AUTH_PFADE,
  routenRegistrar,
  type SocketAdresse,
  wache,
} from "./routes/zugang.ts";

export type AppDeps = {
  log: LogSink;
  now: () => number;
  version: string;
  db: Db;
  schreibDb: SchreibDb;
  auth: Auth;
  /** Where the interface is reached (STEUERZENTRALE_URL), for invitation links */
  url: string;
  /** The keys the database was opened with (src/modules/geheim) */
  schluessel: Schluesselbund;
  /** The socket's address of a request (Bun's requestIP in main.ts; a fixed one in tests) */
  socketAdresse: SocketAdresse;
  /** When the Zentrale started (modules/quellen/lesen.ts) */
  laeuftSeit: number;
  /** How notifications go out, for the test message (modules/benachrichtigung, Z-703) */
  versand?: Versand;
  /** The built interface (STEUERZENTRALE_WEB, modules/web); unset: no files are served */
  web?: string;
};

const AUTH_BASIS = "/api/auth";

/**
 * Better Auth's routes, only the paths in AUTH_PFADE, with the client's address in CLIENT_HEADER
 * for its rate limit; whatever a client put into that header itself is replaced
 */
const betterAuthRoute = (deps: AppDeps) => (c: Context<Anfrage>) => {
  const pfad = new URL(c.req.url).pathname.slice(AUTH_BASIS.length);
  if (!(`${c.req.method} ${pfad}` in AUTH_PFADE)) return c.json({ fehler: "nicht_gefunden" }, 404);
  const anfrage = new Request(c.req.raw);
  anfrage.headers.delete(CLIENT_HEADER);
  const socket = deps.socketAdresse(c.req.raw, c.env);
  const adresse = clientAdresse(anfrage.headers, socket);
  if (adresse) anfrage.headers.set(CLIENT_HEADER, adresse);
  return deps.auth.handler(anfrage);
};

/** The database answers a read; for an external monitor, without a reason why not */
const datenbankAntwortet = (db: Db): boolean => {
  try {
    db.select({ id: betreiber.betreiberId }).from(betreiber).limit(1).all();
    return true;
  } catch {
    return false;
  }
};

/** The HTTP app of the Zentrale; routes stay thin, logic lives in src/modules (docs/plan.md) */
export const createApp = (deps: AppDeps): Hono<Anfrage> => {
  const app = new Hono<Anfrage>();

  app.use(async (c, next) => {
    const start = deps.now();
    await next();
    deps.log(
      formatRequestLog({
        time: new Date(start).toISOString(),
        method: c.req.method,
        path: redactUrl(c.req.url),
        status: c.res.status,
        ms: deps.now() - start,
      }),
    );
  });

  const route = routenRegistrar(app, wache(deps.auth, deps.db, deps.now, new URL(deps.url).origin));
  // For an external monitor (Z-704): no login, nothing but whether the Zentrale and its database
  // answer, and the version; 503 without a reason when the database does not
  route("GET /health", (c) =>
    datenbankAntwortet(deps.db)
      ? c.json({ status: "ok", version: deps.version })
      : c.json({ status: "fehler", version: deps.version }, 503),
  );
  route("GET /api/auth/*", betterAuthRoute(deps));
  route("POST /api/auth/*", betterAuthRoute(deps));
  ersterInhaberRouten(route, deps);
  kontoRouten(route, deps);
  mitgliederRouten(route, deps);
  einladungRouten(route, deps);
  dienstRouten(route, deps);
  betriebRouten(route, deps);
  benachrichtigungRouten(route, deps);
  // The interface's files and the SPA's routes: only what no route took (Z-1004)
  app.notFound((c) => {
    const datei =
      c.req.method === "GET" && deps.web
        ? webDatei(deps.web, new URL(c.req.url).pathname)
        : undefined;
    return datei ? new Response(Bun.file(datei)) : c.text("404 Not Found", 404);
  });

  return app;
};
