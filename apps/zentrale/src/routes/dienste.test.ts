import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLog } from "../db/schema.ts";
import { type TestServer, testServer } from "../testhilfen/server.ts";

/* Overview, services entered by hand and reporting servers over HTTP */
type Person = Awaited<ReturnType<TestServer["inhaber"]>>;
type Uebersicht = {
  befunde: unknown[];
  dienste: { id: string; name: string; quelleId: string | null }[];
  quellen: { id: string; name: string; gemeldetAm: number | null }[];
};

let server: TestServer;
let inhaber: Person;
let mitglied: Pick<Person, "json">;

beforeAll(async () => {
  server = testServer(afterAll);
  inhaber = await server.inhaber();
  mitglied = await server.eingeladen(inhaber, "mitglied");
}, 60_000);

const uebersicht = async (wer: Pick<Person, "json"> = inhaber) =>
  (await wer.json("/api/v1/uebersicht")).daten as Uebersicht;

const melden = (token: string, body: unknown) =>
  server.browser().json("/api/v1/meldung", {
    headers: { authorization: `Bearer ${token}` },
    body: body as Record<string, unknown>,
  });

describe("a service entered by hand", () => {
  it("is made, changed and removed by the owner, each in the audit log", async () => {
    const neu = await inhaber.json("/api/v1/dienste", {
      body: { name: "Wiki", adresse: "https://Wiki.Example.org/" },
    });
    expect(neu.status).toBe(201);
    const { id } = neu.daten as { id: string };
    expect((await uebersicht(mitglied)).dienste).toMatchObject([
      { id, adresse: "https://wiki.example.org", pfad: "/", quelleId: null, aussen: null },
    ]);
    const verfuegbar = await mitglied.json(`/api/v1/dienste/${id}/verfuegbarkeit`);
    expect(verfuegbar.daten).toMatchObject({ monate: expect.any(Array), tage: expect.any(Array) });
    const body = { name: "Wiki 2", adresse: "https://wiki.example.org", pfad: "/health" };
    expect((await inhaber.json(`/api/v1/dienste/${id}`, { method: "PUT", body })).status).toBe(200);
    expect((await uebersicht()).dienste).toMatchObject([{ id, name: "Wiki 2", pfad: "/health" }]);
    const weg = () => inhaber.json(`/api/v1/dienste/${id}`, { method: "DELETE" });
    expect((await weg()).status).toBe(200);
    expect((await uebersicht()).dienste).toEqual([]);
    expect(await weg()).toEqual({ status: 404, daten: { fehler: "kein_dienst" } });
    const eintraege = server.db.select().from(auditLog).all();
    expect(eintraege.filter((e) => e.ziel === `dienste:${id}`).map((e) => e.aktion)).toEqual([
      "dienst.anlegen",
      "dienst.aendern",
      "dienst.entfernen",
    ]);
  });

  it.each([
    { name: "Wiki", adresse: "http://wiki.example.org" },
    { name: "Wiki", adresse: "https://wiki.example.org:8443" },
    { name: "Wiki", adresse: "https://wiki.example.org/health" },
    { name: "Wiki", adresse: "https://kim@wiki.example.org" },
    { name: "Wiki", adresse: "https://203.0.113.10" },
    { name: "Wiki", adresse: "https://wiki.example.org", pfad: "health" },
    { name: "", adresse: "https://wiki.example.org" },
    { name: "Wiki", adresse: "https://wiki.example.org", grund: "unnötig" },
  ])("refuses %o with 400", async (body) => {
    expect((await inhaber.json("/api/v1/dienste", { body })).status).toBe(400);
  });
});

describe("a reporting server", () => {
  it("shows its token once, reports its instances, and its services cannot be changed by hand", async () => {
    const neu = await inhaber.json("/api/v1/quellen", { body: { name: "Server 1" } });
    expect(neu.status).toBe(201);
    const { id, token } = neu.daten as { id: string; token: string };
    expect(await uebersicht()).toMatchObject({ quellen: [{ id, gemeldetAm: null, still: false }] });
    const instanz = { name: "Muster", adresse: "https://muster.example.org", zustand: "laeuft" };
    const meldung = {
      schema: 1,
      instanzen: [{ ...instanz, version: "1.2.3" }],
      pruefungen: [{ name: "RAM", ok: true, text: "40 %" }],
    };
    expect(await melden(token, meldung)).toEqual({ status: 204, daten: null });
    const u = await uebersicht();
    expect(u).toMatchObject({
      dienste: [{ name: "Muster", quelleId: id, meldung: { zustand: "laeuft", version: "1.2.3" } }],
      quellen: [{ id, gemeldetAm: server.jetzt(), pruefungen: [{ name: "RAM", ok: true }] }],
    });
    expect(JSON.stringify(u)).not.toContain(token);
    const d = u.dienste[0]?.id;
    expect(await inhaber.json(`/api/v1/dienste/${d}`, { method: "DELETE" })).toEqual({
      status: 409,
      daten: { fehler: "gemeldet" },
    });
    const erneuert = await inhaber.json(`/api/v1/quellen/${id}/token`, { method: "POST" });
    expect(erneuert.status).toBe(200);
    expect((await melden(token, meldung)).status).toBe(401);
    expect((await inhaber.json(`/api/v1/quellen/${id}`, { method: "DELETE" })).status).toBe(204);
    expect(await uebersicht()).toMatchObject({ dienste: [], quellen: [] });
  });

  it("learns what is wrong with a report, which changes nothing", async () => {
    const neu = await inhaber.json("/api/v1/quellen", { body: { name: "Server 2" } });
    const { token } = neu.daten as { token: string };
    const falsch = await melden(token, {
      schema: 1,
      instanzen: [{ name: "A", adresse: "a", zustand: "laeuft" }],
    });
    expect(falsch).toMatchObject({ status: 400, daten: { fehler: "ungueltig" } });
    expect((falsch.daten as { stellen: string[] }).stellen[0]).toContain("instanzen.0.adresse");
    expect(await uebersicht()).toMatchObject({ dienste: [], quellen: [{ gemeldetAm: null }] });
  });
});
