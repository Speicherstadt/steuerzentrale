import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { TEST_URL } from "../testhilfen/browser.ts";
import { type TestServer, testServer } from "../testhilfen/server.ts";

/* A server's report over HTTP: what happens while it is on its way, and after a restart */
let server: TestServer;
let inhaber: Awaited<ReturnType<TestServer["inhaber"]>>;

beforeAll(async () => {
  server = testServer(afterAll);
  inhaber = await server.inhaber();
}, 60_000);

const quelle = async (name: string) =>
  (await inhaber.json("/api/v1/quellen", { body: { name } })).daten as {
    id: string;
    token: string;
  };
const meldung = (host: string) =>
  JSON.stringify({
    schema: 1,
    instanzen: [{ name: host, adresse: `https://${host}`, zustand: "laeuft" }],
  });
const anfrage = (token: string, body: BodyInit) => ({
  method: "POST",
  headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
  body,
});
const dienste = async () =>
  (
    (await inhaber.json("/api/v1/uebersicht")).daten as {
      dienste: { adresse: string; quelleId: string | null }[];
    }
  ).dienste.map((d) => [d.adresse, d.quelleId]);

it("takes nothing from a server removed while its report was on its way", async () => {
  const { id, token } = await quelle("Weg");
  let rest = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      rest = () => {
        c.enqueue(new TextEncoder().encode(meldung("geist.example.org")));
        c.close();
      };
    },
  });
  const antwort = server.app.request(`${TEST_URL}/api/v1/meldung`, anfrage(token, body));
  await new Promise((fertig) => setTimeout(fertig, 20));
  expect((await inhaber.json(`/api/v1/quellen/${id}`, { method: "DELETE" })).status).toBe(204);
  rest();
  expect((await antwort).status).toBe(401);
  expect(await dienste()).toEqual([]);
});

it("leaves another server its service after the Zentrale was away", async () => {
  const eins = await quelle("Eins");
  const zwei = await quelle("Zwei");
  await server.app.request(
    `${TEST_URL}/api/v1/meldung`,
    anfrage(eins.token, meldung("x.example.org")),
  );
  // away for an hour: neither server could report
  server.uhr.ms += 3_600_000;
  const neu = createApp({ ...server.deps, laeuftSeit: server.uhr.ms });
  server.uhr.ms += 1000;
  await neu.request(`${TEST_URL}/api/v1/meldung`, anfrage(zwei.token, meldung("x.example.org")));
  expect(await dienste()).toContainEqual(["https://x.example.org", eins.id]);
});

it("takes one report a minute from a server, so a stolen token cannot fill the disk", async () => {
  const { token } = await quelle("Eilig");
  const melden = async () =>
    (
      await server.app.request(
        `${TEST_URL}/api/v1/meldung`,
        anfrage(token, meldung("eilig.example.org")),
      )
    ).status;
  expect(await melden()).toBe(204);
  server.uhr.ms += 59_000;
  expect(await melden()).toBe(429);
  server.uhr.ms += 1000;
  expect(await melden()).toBe(204);
});

it("takes a report after the clock of the Zentrale was set back", async () => {
  const { token } = await quelle("Uhr");
  const melden = async () =>
    (
      await server.app.request(
        `${TEST_URL}/api/v1/meldung`,
        anfrage(token, meldung("uhr.example.org")),
      )
    ).status;
  expect(await melden()).toBe(204);
  server.uhr.ms -= 3_600_000;
  expect(await melden()).toBe(204);
});
