import { promises as dnsPromises } from "node:dns";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { VERSION } from "@steuerzentrale/planung";
import type { Server } from "bun";
import { createApp } from "./app.ts";
import { createAuth } from "./auth/auth.ts";
import { oeffneDatenbank } from "./db/oeffnen.ts";
import type { Schluesselbund } from "./db/schluessel.ts";
import { parseEnv } from "./env.ts";
import { einrichtungscodeErzeugen } from "./modules/anmeldung/einrichtungscode.ts";
import { aufbewahrungsSchleife } from "./modules/aufbewahrung/index.ts";
import { aussenSchleife, ZEITLIMIT_MS } from "./modules/aussen/pruefen.ts";
import { sonde } from "./modules/aussen/sonde.ts";
import { befundeSchleife } from "./modules/befunde/index.ts";
import { benachrichtigungsSchleife, versandImBetrieb } from "./modules/benachrichtigung/index.ts";
import { rotieren } from "./modules/geheim/index.ts";
import { DATEI, type Ergebnis, sichern, wiederherstellen } from "./modules/sicherung/index.ts";

const log = (line: string) => console.log(line);

const abbrechen = (reasons: string[]): never => {
  console.error(JSON.stringify({ msg: "refusing to start", reasons }));
  process.exit(1);
};

const readEnv = () => {
  try {
    return parseEnv(process.env);
  } catch (error) {
    // The reason names the variable, never its value
    const issues = (error as { issues?: { path: PropertyKey[]; message: string }[] }).issues;
    return abbrechen(
      issues?.map((issue) => `${issue.path.join(".")}: ${issue.message}`) ?? [
        "invalid environment",
      ],
    );
  }
};

const openDatabase = (dataDir: string, schluessel: Schluesselbund) => {
  try {
    mkdirSync(dataDir, { recursive: true });
    // Opening applies the migrations embedded in the binary; a changed one stops the start
    return oeffneDatenbank(join(dataDir, DATEI), Date.now(), schluessel);
  } catch (error) {
    return abbrechen([String((error as Error).message ?? error)]);
  }
};

const env = readEnv();

/** The end of `sichern` and `wiederherstellen`: the path, never a secret, in the log */
const sicherungBeenden = (r: Ergebnis, msg: string, datei: string): never => {
  if (r.ok) {
    log(JSON.stringify({ msg, datei }));
    process.exit(0);
  }
  console.error(JSON.stringify({ msg: `${msg}: failed`, reason: r.grund }));
  process.exit(1);
};

const sicherungsDatei = (befehl: string): string => {
  const datei = process.argv[3];
  if (datei) return datei;
  console.error(JSON.stringify({ msg: `usage: steuerzentrale ${befehl} <datei>` }));
  return process.exit(2);
};

// `steuerzentrale wiederherstellen <datei>`: a backup into the empty data directory of a
// new server, before anything opens the database there, which would make an empty one
if (process.argv[2] === "wiederherstellen") {
  const datei = sicherungsDatei("wiederherstellen");
  const r = wiederherstellen(datei, env.dataDir, (pfad) =>
    oeffneDatenbank(pfad, Date.now(), env.schluessel),
  );
  sicherungBeenden(r, "restored", datei);
}
if (process.argv[2] === "sichern" && !existsSync(join(env.dataDir, DATEI)))
  abbrechen([`no database in ${env.dataDir} to back up`]);

const datenbank = openDatabase(env.dataDir, env.schluessel);

// `steuerzentrale sichern <datei>`: a consistent copy of the database while the Zentrale
// runs, for restic to take to the S3 target; the key is never part of it
if (process.argv[2] === "sichern") {
  const datei = sicherungsDatei("sichern");
  sicherungBeenden(sichern(datenbank, datei), "backed up", datei);
}

// `steuerzentrale schluessel-rotieren`: every secret anew with STEUERZENTRALE_SECRET_KEY, the old
// key in STEUERZENTRALE_SECRET_KEY_ALT; afterwards the old key can go
if (process.argv[2] === "schluessel-rotieren") {
  try {
    const anzahl = rotieren(datenbank, Date.now());
    log(
      JSON.stringify({
        msg: "key rotated",
        schluessel: env.schluessel.aktuell.id,
        geheimnisse: anzahl,
      }),
    );
    process.exit(0);
  } catch (error) {
    console.error(
      JSON.stringify({ msg: "rotation failed", reason: String((error as Error).message) }),
    );
    process.exit(1);
  }
}

const { db, schreibDb } = datenbank;
const planen = (lauf: () => void, ms: number) => {
  setInterval(lauf, ms);
};
const laeuftSeit = Date.now();
aufbewahrungsSchleife(db, schreibDb, Date.now, planen, log);
// The check of every service from outside, every minute; the resolver asks the name servers of
// /etc/resolv.conf itself, twice at most
if (env.aussenPruefung) {
  const aufloeser = new dnsPromises.Resolver({ timeout: 2_000, tries: 2 });
  aussenSchleife(
    {
      db,
      schreibDb,
      now: Date.now,
      log,
      sonde: sonde({
        aufloeser: {
          resolve4: (host) => aufloeser.resolve4(host),
          resolve6: (host) => aufloeser.resolve6(host),
        },
        port: 443,
        zeitlimitMs: ZEITLIMIT_MS,
      }),
    },
    planen,
  );
}
// What is wrong now, from checks and reports, every 30 s
befundeSchleife({ db, schreibDb, now: Date.now, laeuftSeit, log }, planen);
// Notifications: every 15 s the new events to their recipients, by mail and webhook
const versand = versandImBetrieb(fetch);
benachrichtigungsSchleife(
  { db, schreibDb, schluessel: env.schluessel, versand, now: Date.now, url: env.url, log },
  planen,
);
const auth = createAuth({ schreibDb, url: env.url, geheimnis: datenbank.anmeldeGeheimnis });

const app = createApp({
  log,
  now: Date.now,
  version: VERSION,
  db,
  schreibDb,
  auth,
  url: env.url,
  schluessel: env.schluessel,
  socketAdresse: (request, server) => (server as Server<unknown>).requestIP(request)?.address,
  laeuftSeit,
  versand,
  ...(env.web === undefined ? {} : { web: env.web }),
});
// The largest body anyone sends is a server's report: a few hundred bytes per instance
const server = Bun.serve({
  port: env.port,
  hostname: env.host,
  fetch: app.fetch,
  maxRequestBodySize: 1024 * 1024,
});
log(JSON.stringify({ msg: "listening", url: server.url.href, version: VERSION }));
// As PID 1 of its container a signal without a handler is ignored: `podman stop` would
// wait its 10 s and kill. Every write is a transaction of its own, so stopping at once is safe
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.on(signal, () => {
    log(JSON.stringify({ msg: "stopping", signal }));
    process.exit(0);
  });

// Without any member the first owner comes in with this code (docs/plan.md, "Anmeldung an der
// Zentrale"): the one secret ever written to the log, once, valid 24 hours and once
const einrichtung = einrichtungscodeErzeugen(db, schreibDb, Date.now());
if (einrichtung)
  log(
    JSON.stringify({
      msg: "setup code for the first owner",
      code: einrichtung.code,
      gueltigBis: new Date(einrichtung.gueltigBis).toISOString(),
      url: `${env.url}/erster-inhaber`,
    }),
  );
