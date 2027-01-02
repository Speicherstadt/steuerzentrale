import { describe, expect, it, vi } from "vitest";
import { account, member, session, user } from "../db/auth-schema.ts";
import { einladungen, mitglieder } from "../db/schema.ts";
import { PASSWORT, type TestServer, testServer } from "../testhilfen/server.ts";

const TOM = "tom@betreiber.test";

type Inhaber = Awaited<ReturnType<TestServer["inhaber"]>>;

const einladen = async (von: Pick<Inhaber, "json">) => {
  const { status, daten } = await von.json("/api/v1/einladungen", { body: { rolle: "mitglied" } });
  if (status !== 201) throw new Error(`einladen ${status}`);
  const { einladungId, link } = daten as { einladungId: string; link: string };
  return { einladungId, token: link.split("#")[1] ?? "" };
};

const annehmen = (browser: Pick<Inhaber, "json">, token: string) =>
  browser.json("/api/v1/einladung/annehmen", {
    body: { token, name: "Tom Technik", email: TOM, passwort: PASSWORT },
  });

/** Runs `dazwischen` once, when the account is made but the invitation not yet marked accepted */
const waehrendDerAnnahme = (server: TestServer, dazwischen: () => Promise<void>) => {
  const anlegen = server.auth.kontoAnlegen;
  vi.spyOn(server.auth, "kontoAnlegen").mockImplementationOnce(async (angaben) => {
    const konto = await anlegen(angaben);
    await dazwischen();
    return konto;
  });
};

/** Everything an account leaves in the database, by the ids of the people */
const konten = (server: TestServer) => ({
  nutzer: server.db.select({ id: user.id }).from(user).all(),
  zugangsdaten: server.db.select({ id: account.userId }).from(account).all(),
  mitgliedschaften: server.db.select({ id: member.userId }).from(member).all(),
  sitzungen: server.db.select({ id: session.userId }).from(session).all(),
  mitglieder: server.db.select({ id: mitglieder.nutzerId }).from(mitglieder).all(),
});

describe("an invitation withdrawn while it is being accepted", () => {
  it("is refused, and leaves neither account nor membership nor session", async () => {
    const server = testServer();
    const inhaber = await server.inhaber();
    const { einladungId, token } = await einladen(inhaber);
    const vorher = konten(server);
    waehrendDerAnnahme(server, async () => {
      const weg = await inhaber.anfrage(`/api/v1/einladungen/${einladungId}`, { method: "DELETE" });
      expect(weg.status).toBe(204);
    });
    const tom = server.browser();
    expect(await annehmen(tom, token)).toEqual({
      status: 404,
      daten: { fehler: "einladung_ungueltig" },
    });
    expect(konten(server)).toEqual(vorher);
    expect((await tom.json("/api/v1/ich")).status).toBe(401);
  });

  it("does not block the address for a new invitation", async () => {
    const server = testServer();
    const inhaber = await server.inhaber();
    const { einladungId, token } = await einladen(inhaber);
    waehrendDerAnnahme(server, async () => {
      await inhaber.anfrage(`/api/v1/einladungen/${einladungId}`, { method: "DELETE" });
    });
    await annehmen(server.browser(), token);
    const neu = await einladen(inhaber);
    expect((await annehmen(server.browser(), neu.token)).status).toBe(201);
  });

  it("is refused the same way when the inviting owner is removed", async () => {
    const server = testServer();
    const inhaber = await server.inhaber();
    const zweite = await server.eingeladen(inhaber, "inhaber");
    const { token } = await einladen(zweite);
    waehrendDerAnnahme(server, async () => {
      const weg = await inhaber.anfrage(`/api/v1/mitglieder/${zweite.nutzerId}`, {
        method: "DELETE",
      });
      expect(weg.status).toBe(204);
    });
    const tom = server.browser();
    expect(await annehmen(tom, token)).toEqual({
      status: 404,
      daten: { fehler: "einladung_ungueltig" },
    });
    expect(server.db.select({ email: user.email }).from(user).all()).not.toContainEqual({
      email: TOM,
    });
    expect(konten(server).mitgliedschaften).toEqual([{ id: inhaber.nutzerId }]);
    expect(konten(server).mitglieder).toEqual([{ id: inhaber.nutzerId }]);
    expect((await tom.json("/api/v1/ich")).status).toBe(401);
  });
});

describe("an acceptance that fails for another reason", () => {
  it("answers 500 and takes the account back", async () => {
    const server = testServer();
    const inhaber = await server.inhaber();
    const { einladungId, token } = await einladen(inhaber);
    const vorher = konten(server);
    server.sqlite.run(
      "CREATE TRIGGER kaputt BEFORE INSERT ON mitglieder BEGIN SELECT RAISE(ABORT, 'kaputt'); END",
    );
    expect((await annehmen(server.browser(), token)).status).toBe(500);
    expect(konten(server)).toEqual(vorher);
    expect(server.db.select().from(einladungen).all()).toEqual([
      expect.objectContaining({ einladungId, angenommenAm: null }),
    ]);
  });
});
