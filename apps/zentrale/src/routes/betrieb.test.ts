import { describe, expect, it } from "vitest";
import { alleSeiten, ereignisEinfuegen } from "../testhilfen/betrieb.ts";
import { testServer } from "../testhilfen/server.ts";

/* Events and the audit log page by page, every row exactly once, also when new rows come between two pages */

const mitInhaber = async () => {
  const server = testServer();
  const inhaber = await server.inhaber();
  return { server, inhaber };
};

const ids = (zeilen: Record<string, unknown>[], feld: string) => zeilen.map((z) => String(z[feld]));

describe("GET /api/v1/ereignisse", () => {
  it("gives every event exactly once, newest first, while new ones arrive", async () => {
    const { server, inhaber } = await mitInhaber();
    // seven events, two in the same millisecond: the id keeps their order
    for (const zeitpunkt of [10, 20, 20, 30, 40, 50, 60])
      ereignisEinfuegen(server.schreibDb, inhaber.betreiberId, { zeitpunkt });
    const alle = (
      (await inhaber.json("/api/v1/ereignisse?anzahl=200")).daten as {
        eintraege: { ereignisId: string; zeitpunkt: number }[];
      }
    ).eintraege;
    expect(alle.map((e) => e.zeitpunkt)).toEqual([60, 50, 40, 30, 20, 20, 10]);

    const gelesen = await alleSeiten(inhaber, "/api/v1/ereignisse", 3, () => {
      ereignisEinfuegen(server.schreibDb, inhaber.betreiberId, { zeitpunkt: 100 });
      ereignisEinfuegen(server.schreibDb, inhaber.betreiberId, { zeitpunkt: 20 });
    });
    const gelesenIds = ids(gelesen, "ereignisId");
    expect(new Set(gelesenIds).size).toBe(gelesenIds.length);
    for (const e of alle) expect(gelesenIds).toContain(e.ereignisId);
  });

  it("narrows by severity, kind and target", async () => {
    const { server, inhaber } = await mitInhaber();
    const b = inhaber.betreiberId;
    ereignisEinfuegen(server.schreibDb, b, { zeitpunkt: 1, schwere: "warn", ziel: "dienst:d1" });
    ereignisEinfuegen(server.schreibDb, b, { zeitpunkt: 2, schwere: "fehler", art: "stoerung" });
    ereignisEinfuegen(server.schreibDb, b, { zeitpunkt: 3, schwere: "info", ziel: "dienst:d2" });
    const lesen = async (q: string) =>
      (
        (await inhaber.json(`/api/v1/ereignisse?${q}`)).daten as {
          eintraege: { zeitpunkt: number }[];
        }
      ).eintraege.map((e) => e.zeitpunkt);
    expect(await lesen("schwere=warn&schwere=fehler")).toEqual([2, 1]);
    expect(await lesen("art=stoerung")).toEqual([2]);
    expect(await lesen("ziel=dienst:d2")).toEqual([3]);
  });

  it("refuses a cursor it did not hand out and a size out of range", async () => {
    const { inhaber } = await mitInhaber();
    for (const q of ["weiter=kaputt", "anzahl=0", "anzahl=201", "anzahl=zwei"])
      expect((await inhaber.json(`/api/v1/ereignisse?${q}`)).status, q).toBe(400);
  });
});

describe("GET /api/v1/audit", () => {
  it("gives every entry exactly once while new ones arrive", async () => {
    const { server, inhaber } = await mitInhaber();
    for (let n = 0; n < 5; n += 1)
      ereignisEinfuegen(server.schreibDb, inhaber.betreiberId, { zeitpunkt: n });
    const vorher = ids(
      ((await inhaber.json("/api/v1/audit?anzahl=200")).daten as { eintraege: never[] }).eintraege,
      "nummer",
    );
    expect(vorher.length).toBeGreaterThan(5);
    const gelesen = ids(
      await alleSeiten(inhaber, "/api/v1/audit", 2, () =>
        ereignisEinfuegen(server.schreibDb, inhaber.betreiberId, { zeitpunkt: 99 }),
      ),
      "nummer",
    );
    expect(new Set(gelesen).size).toBe(gelesen.length);
    for (const nummer of vorher) expect(gelesen).toContain(nummer);
  });

  it("shows a token's hash only as left out, and names person and server", async () => {
    const { server, inhaber } = await mitInhaber();
    const { daten } = await inhaber.json("/api/v1/quellen", { body: { name: "Server 1" } });
    const { id, token } = daten as { id: string; token: string };
    const lesen = async (q: string) =>
      (
        (await inhaber.json(`/api/v1/audit?${q}`)).daten as {
          eintraege: { akteur: unknown; ziel: string; inhalt: { zeile: { hash?: string } } }[];
        }
      ).eintraege;
    const eintraege = await lesen("aktion=quelle.anlegen");
    expect(eintraege.find((e) => e.ziel === `tokens:${id}`)?.inhalt.zeile.hash).toBe(
      "[ausgelassen]",
    );
    await server.browser().json("/api/v1/meldung", {
      headers: { authorization: `Bearer ${token}` },
      body: {
        schema: 1,
        instanzen: [{ name: "A", adresse: "https://a.example.org", zustand: "laeuft" }],
      },
    });
    expect((await lesen("aktion=dienst.abgleich"))[0]?.akteur).toEqual({
      art: "quelle",
      id,
      name: "Server 1",
    });
    const erster = await inhaber.json(`/api/v1/audit?akteur=${inhaber.nutzerId}`);
    expect((erster.daten as { eintraege: { akteur: unknown }[] }).eintraege[0]?.akteur).toEqual({
      art: "person",
      id: inhaber.nutzerId,
      name: "Ines Inhaber",
    });
  });

  it("is read by both roles: a member sees everything", async () => {
    const { server, inhaber } = await mitInhaber();
    const mitglied = await server.eingeladen(inhaber, "mitglied");
    expect((await inhaber.json("/api/v1/audit")).status).toBe(200);
    expect((await mitglied.json("/api/v1/audit")).status).toBe(200);
    for (const pfad of ["/api/v1/uebersicht", "/api/v1/ereignisse"])
      expect((await mitglied.json(pfad)).status, pfad).toBe(200);
  });
});
