import { randomUUID } from "node:crypto";
import { type APIRequestContext, expect } from "@playwright/test";

/**
 * A reporting server over the API, and one report of it (it may send one a minute) with one
 * instance, `teil` over its values, and one failed check
 */
export const serverMeldet = async (
  request: APIRequestContext,
  teil: Record<string, unknown> = {},
) => {
  const kennung = randomUUID().slice(0, 8);
  const server = `Server ${kennung}`;
  const instanz = `Instanz ${kennung}`;
  const neu = await request.post("/api/v1/quellen", { data: { name: server } });
  expect(neu.status()).toBe(201);
  const { token } = (await neu.json()) as { id: string; token: string };
  const antwort = await request.post("/api/v1/meldung", {
    headers: { authorization: `Bearer ${token}` },
    data: {
      schema: 1,
      instanzen: [
        {
          name: instanz,
          adresse: `https://i-${kennung}.example.org`,
          zustand: "laeuft",
          version: "1.2.3",
          sicherungAm: new Date().toISOString(),
          speicherBytes: 3 * 1024 ** 3,
          ...teil,
        },
      ],
      pruefungen: [{ name: "Platte", ok: false, text: "91 % belegt" }],
    },
  });
  expect(antwort.status()).toBe(204);
  return { server, instanz };
};
