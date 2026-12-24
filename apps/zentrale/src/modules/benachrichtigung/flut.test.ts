import { statSync } from "node:fs";
import { expect, it } from "vitest";
import { ereignisEinfuegen } from "../../testhilfen/betrieb.ts";
import { testServer } from "../../testhilfen/server.ts";
import { quelleAnlegen } from "../quellen/index.ts";
import { empfaengerAnlegen, zustellungenAnlegen } from "./index.ts";
import { type Versand, zustellungenSenden } from "./zustellen.ts";

const RUNDEN = 10;

/** One server's token, reports that each name 1000 other hosts, `abstand` ms apart */
const fluten = async (abstand: number) => {
  const s = testServer();
  const { betreiberId } = await s.inhaber();
  const k = { betreiberId, akteur: "test", jetzt: s.jetzt(), grund: "Test" };
  const { token } = quelleAnlegen(s.schreibDb, k, "Angreifer");
  empfaengerAnlegen(s.deps, k, { art: "mail", adresse: "info@betreiber.test", abSchwere: "info" });
  const groesse = () => {
    s.sqlite.run("PRAGMA wal_checkpoint(TRUNCATE)");
    return statSync(s.pfad).size;
  };
  const vorher = groesse();
  for (let r = 0; r < RUNDEN; r += 1) {
    s.stelleUhr(s.jetzt() + abstand);
    await s.app.request("/api/v1/meldung", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({
        schema: 1,
        instanzen: Array.from({ length: 1000 }, (_, i) => ({
          name: `${r}-${i}`.padEnd(200, "n"),
          adresse: `https://r${r}i${i}.example.org`,
          pfad: `/${"p".repeat(199)}`,
          zustand: "laeuft",
        })),
      }),
    });
  }
  return { s, betreiberId, zuwachsMb: Math.round((groesse() - vorher) / 1024 / 1024) };
};

it("attack: a stolen server token does not hold back the fault of another server", async () => {
  // as often as a server may report
  const { s, betreiberId } = await fluten(60_000);
  zustellungenAnlegen(s.db, s.schreibDb, s.jetzt());
  s.stelleUhr(s.jetzt() + 15_000);
  ereignisEinfuegen(s.schreibDb, betreiberId, {
    zeitpunkt: s.jetzt(),
    schwere: "fehler",
    art: "stoerung",
    text: "Buchladen: von außen nicht erreichbar",
  });
  const gesendet: string[] = [];
  const mail: Versand["mail"] = async (_zugang, m) => {
    gesendet.push(m.betreff);
    return { ok: true };
  };
  const versand = { mail } as Versand;
  s.sqlite.run(
    `INSERT INTO benachrichtigung_einstellungen (betreiber_id, smtp_host, smtp_port, smtp_sicherheit, absender, geaendert_am)
     VALUES ('${betreiberId}', 'localhost', 25, 'keine', 'z@betreiber.test', 1)`,
  );
  // five minutes of the loop, one run every 15 s, with a mail server that answers at once
  for (let i = 0; i < 20; i += 1) {
    zustellungenAnlegen(s.db, s.schreibDb, s.jetzt());
    await zustellungenSenden({ ...s.deps, versand, now: s.jetzt });
    s.stelleUhr(s.jetzt() + 15_000);
  }
  expect({
    gesendet: gesendet.length,
    stoerung: gesendet.filter((b) => b.includes("Buchladen")),
  }).toEqual({
    gesendet: expect.any(Number),
    stoerung: ["[Störung] Buchladen: von außen nicht erreichbar"],
  });
}, 120_000);

it("attack: a stolen server token cannot fill the disk through the append-only audit log", async () => {
  const { zuwachsMb } = await fluten(0);
  // ten reports of one server in one minute; an honest one sends one in five
  expect(zuwachsMb).toBeLessThan(10);
}, 120_000);
