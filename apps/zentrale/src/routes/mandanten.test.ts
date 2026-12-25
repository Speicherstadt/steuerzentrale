import { describe, expect, it } from "vitest";
import { dienste, mitglieder, quellen } from "../db/schema.ts";
import { type TestServer, testServer } from "../testhilfen/server.ts";

type Person = Pick<Awaited<ReturnType<TestServer["inhaber"]>>, "json">;

/*
 * No operator sees or changes another's members and invitations (docs/entwicklung.md: a
 * test per endpoint). In stage 1 there is one operator; the second comes in as a partner will.
 */
const zwei = async () => {
  const server = testServer();
  const teufel = await server.inhaber();
  const partner = await server.weitererBetreiber("Partner GmbH", "pia@partner.test");
  return { server, teufel, partner };
};

const einladungVon = async (person: Person) => {
  const { daten } = await person.json("/api/v1/einladungen", { body: { rolle: "inhaber" } });
  return daten as { einladungId: string; link: string };
};

describe("no operator reaches another's data", () => {
  it("GET /api/v1/ich names one's own operator", async () => {
    const { teufel, partner } = await zwei();
    expect((await teufel.json("/api/v1/ich")).daten).toMatchObject({
      betreiber: { name: "Teufel IT" },
    });
    expect((await partner.json("/api/v1/ich")).daten).toMatchObject({
      betreiber: { name: "Partner GmbH" },
    });
  });

  it("GET /api/v1/mitglieder lists one's own members only", async () => {
    const { teufel, partner } = await zwei();
    const liste = (await partner.json("/api/v1/mitglieder")).daten as {
      mitglieder: { nutzerId: string }[];
    };
    expect(liste.mitglieder.map((m) => m.nutzerId)).toEqual([partner.nutzerId]);
    expect(JSON.stringify(liste)).not.toContain(teufel.email);
  });

  it("PATCH and DELETE /api/v1/mitglieder/:nutzerId do not touch another's member", async () => {
    const { server, teufel, partner } = await zwei();
    const pfad = `/api/v1/mitglieder/${teufel.nutzerId}`;
    expect(
      (await partner.json(pfad, { method: "PATCH", body: { rolle: "mitglied" } })).status,
    ).toBe(404);
    expect((await partner.json(pfad, { method: "DELETE" })).status).toBe(404);
    expect(server.db.select().from(mitglieder).all()).toContainEqual(
      expect.objectContaining({
        betreiberId: teufel.betreiberId,
        nutzerId: teufel.nutzerId,
        rolle: "inhaber",
      }),
    );
  });

  it("GET, POST and DELETE /api/v1/einladungen stay within one's own operator", async () => {
    const { teufel, partner } = await zwei();
    const { einladungId } = await einladungVon(teufel);
    expect((await partner.json("/api/v1/einladungen")).daten).toEqual({ einladungen: [] });
    expect(
      (await partner.json(`/api/v1/einladungen/${einladungId}`, { method: "DELETE" })).status,
    ).toBe(404);
    expect((await teufel.json("/api/v1/einladungen")).daten).toMatchObject({
      einladungen: [{ einladungId }],
    });
  });

  it("an accepted invitation makes a member of the inviting operator only", async () => {
    const { server, teufel, partner } = await zwei();
    const { link } = await einladungVon(partner);
    const token = link.split("#")[1] ?? "";
    const neu = server.browser();
    const { daten } = await neu.json("/api/v1/einladung/annehmen", {
      body: {
        token,
        name: "Paul",
        email: "paul@partner.test",
        passwort: "lang-genug-und-geheim-1",
      },
    });
    const { nutzerId } = daten as { nutzerId: string };
    expect(
      server.db
        .select()
        .from(mitglieder)
        .all()
        .filter((m) => m.nutzerId === nutzerId),
    ).toEqual([expect.objectContaining({ betreiberId: partner.betreiberId })]);
    expect(teufel.betreiberId).not.toBe(partner.betreiberId);
  });

  const dienstBei = async (person: Person, name: string) => {
    const { daten } = await person.json("/api/v1/dienste", {
      body: { name, adresse: `https://${name.toLowerCase()}.example.org`, pfad: "/" },
    });
    return (daten as { id: string }).id;
  };
  const quelleBei = async (person: Person) =>
    (await person.json("/api/v1/quellen", { body: { name: "S" } })).daten as {
      id: string;
      token: string;
    };

  it("GET /api/v1/uebersicht shows one's own services, servers and findings only", async () => {
    const { teufel, partner } = await zwei();
    const id = await dienstBei(teufel, "Eigen");
    await quelleBei(teufel);
    expect((await partner.json("/api/v1/uebersicht")).daten).toEqual({
      befunde: [],
      dienste: [],
      quellen: [],
    });
    expect((await partner.json(`/api/v1/dienste/${id}/verfuegbarkeit`)).status).toBe(404);
  });

  it("PUT and DELETE do not touch another's service or server", async () => {
    const { server, teufel, partner } = await zwei();
    const id = await dienstBei(teufel, "Eigen");
    const q = await quelleBei(teufel);
    const body = { name: "X", adresse: "https://x.example.org", pfad: "/" };
    for (const [method, pfad, angaben] of [
      ["PUT", `dienste/${id}`, { body }],
      ["DELETE", `dienste/${id}`],
      ["DELETE", `quellen/${q.id}`],
      ["POST", `quellen/${q.id}/token`],
    ] as const)
      expect((await partner.json(`/api/v1/${pfad}`, { method, ...angaben })).status, pfad).toBe(
        404,
      );
    expect(server.db.select().from(dienste).all()).toMatchObject([
      { name: "Eigen", entferntAm: null },
    ]);
    expect(server.db.select().from(quellen).get()?.entferntAm).toBeNull();
  });

  it("a server's report stays with the operator of its token", async () => {
    const { server, teufel, partner } = await zwei();
    await dienstBei(teufel, "A");
    const { token } = await quelleBei(partner);
    const { status } = await server.browser().json("/api/v1/meldung", {
      headers: { authorization: `Bearer ${token}` },
      body: {
        schema: 1,
        instanzen: [{ name: "Neu", adresse: "https://a.example.org", zustand: "laeuft" }],
      },
    });
    expect(status).toBe(204);
    const zeilen = server.db.select().from(dienste).all();
    expect(zeilen.map((d) => [d.betreiberId, d.name]).sort()).toEqual(
      [
        [teufel.betreiberId, "A"],
        [partner.betreiberId, "Neu"],
      ].sort(),
    );
  });
});
