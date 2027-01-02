import { expect, it } from "vitest";
import { dienstEinfuegen, zweiBetreiber } from "../../testhilfen/betrieb.ts";
import { dienstAendern } from "../dienste/index.ts";
import { pruefungLesen } from "../dienste/lesen.ts";
import { ergebnisAnnehmen } from "./pruefen.ts";

const T = Date.UTC(2026, 10, 23, 12);

it("forgets the certificate of the address a service had before", () => {
  const u = zweiBetreiber();
  dienstEinfuegen(u.schreibDb, "b1", "d1");
  const d = { betreiberId: "b1", dienstId: "d1" };
  const tls = { ok: true as const, gueltigBis: T + 86_400_000 };
  const http = { ok: true as const, status: 200, ms: 1 };
  ergebnisAnnehmen(u, d, { dns: { ok: true, a: [], aaaa: [] }, tls, http }, T);
  const kontext = { betreiberId: "b1", akteur: "test", jetzt: T, grund: "Test" };
  const neu = { name: "D", host: "neu.example.org", pfad: "/" };
  dienstAendern(u.db, u.schreibDb, kontext, "d1", neu);
  ergebnisAnnehmen(u, d, { dns: { ok: false, fehler: "ENOTFOUND" } }, T + 60_000);
  expect(pruefungLesen(u.db, "b1", "d1")?.zertifikatBis).toBeNull();
});
