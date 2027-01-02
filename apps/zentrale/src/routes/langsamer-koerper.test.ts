import { expect, it } from "vitest";
import { dienste } from "../db/schema.ts";
import { offeneEinladungen } from "../modules/mitglieder/index.ts";
import { quelleAnlegen, quelleEntfernen, tokenErneuern } from "../modules/quellen/index.ts";
import { TEST_URL, testServer } from "../testhilfen/server.ts";

const warte = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** A request whose headers arrive now and whose body the attacker finishes later */
const langsam = (body: string) => {
  let steuerung: ReadableStreamDefaultController<Uint8Array> | undefined;
  const strom = new ReadableStream<Uint8Array>({
    start: (c) => {
      steuerung = c;
      c.enqueue(new TextEncoder().encode(body.slice(0, 1)));
    },
  });
  const ende = () => {
    steuerung?.enqueue(new TextEncoder().encode(body.slice(1)));
    steuerung?.close();
  };
  return { strom, ende };
};

it("attack: a removed owner gets no invitation from a request kept open", async () => {
  const s = testServer();
  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: s.app.fetch });
  try {
    const ines = await s.inhaber();
    const mallory = await s.eingeladen(ines, "inhaber", "mallory@betreiber.test");
    // Mallory's browser session, taken from a request it makes itself
    let cookie = "";
    const alt = s.app.request.bind(s.app);
    s.app.request = ((pfad: string, init: RequestInit) => {
      cookie = new Headers(init.headers).get("cookie") ?? "";
      return alt(pfad, init);
    }) as never;
    expect((await mallory.json("/api/v1/ich")).status).toBe(200);
    s.app.request = alt as never;

    const { strom, ende } = langsam(JSON.stringify({ rolle: "inhaber" }));
    const offen = fetch(`${server.url.origin}/api/v1/einladungen`, {
      method: "POST",
      headers: { cookie, origin: TEST_URL, "content-type": "application/json" },
      body: strom,
      duplex: "half",
    } as RequestInit);
    await warte(300);
    const weg = await ines.anfrage(`/api/v1/mitglieder/${mallory.nutzerId}`, { method: "DELETE" });
    expect(weg.status).toBe(204);
    expect((await mallory.json("/api/v1/ich")).status).toBe(403);
    ende();
    const antwort = await offen;
    expect(antwort.status).toBe(403);
    expect(offeneEinladungen(s.db, ines.betreiberId)).toEqual([]);
  } finally {
    server.stop(true);
  }
});

it.each(["renewed", "removed"])(
  "attack: a report kept open is refused once its token is %s",
  async (art) => {
    const s = testServer();
    const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: s.app.fetch });
    try {
      const ines = await s.inhaber();
      const k = { betreiberId: ines.betreiberId, akteur: "test", jetzt: s.jetzt(), grund: "Test" };
      const q = quelleAnlegen(s.schreibDb, k, "S1");
      const { strom, ende } = langsam(
        JSON.stringify({
          schema: 1,
          instanzen: [{ name: "Geist", adresse: "https://geist.example.org", zustand: "laeuft" }],
        }),
      );
      const offen = fetch(`${server.url.origin}/api/v1/meldung`, {
        method: "POST",
        headers: { authorization: `Bearer ${q.token}` },
        body: strom,
        duplex: "half",
      } as RequestInit);
      await warte(300);
      if (art === "renewed") tokenErneuern(s.db, s.schreibDb, k, q.quelleId);
      else quelleEntfernen(s.db, s.schreibDb, k, q.quelleId);
      ende();
      expect((await offen).status).toBe(401);
      expect(s.db.select().from(dienste).all()).toEqual([]);
    } finally {
      server.stop(true);
    }
  },
);
