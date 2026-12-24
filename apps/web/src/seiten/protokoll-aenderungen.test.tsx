import { setLocale } from "@steuerzentrale/ui";
import { afterEach, beforeEach, expect, it } from "vitest";
import { type AuditEintrag, zentraleEinsetzen } from "../daten/zentrale.ts";
import { demoZentrale } from "../demo/zentrale.ts";
import { aufraeumen, demoEinsetzen, oeffne } from "./test-dom.tsx";

beforeEach(() => {
  setLocale("de", { reload: false });
  demoEinsetzen();
});
afterEach(aufraeumen);

it("names the server whose report changed something", async () => {
  // as GET /api/v1/audit answers for an entry of a server's report (modules/betrieb/audit.ts)
  const eintrag: AuditEintrag = {
    nummer: 1,
    zeitpunkt: 0,
    akteur: { art: "quelle", id: "0b6f7c1e", name: "Server 1" },
    aktion: "dienst.abgleich",
    ziel: "dienste:d1",
    verweis: null,
    grund: "Meldung",
  };
  zentraleEinsetzen({
    ...demoZentrale(),
    audit: async () => ({
      ok: true,
      status: 200,
      daten: { eintraege: [eintrag], weiter: null },
    }),
  });
  const { root } = await oeffne("/protokoll?tab=aenderungen");
  const wer = root.querySelector("tbody tr td:nth-child(2)")?.textContent;
  expect(wer).toContain("Server 1");
  expect(wer).not.toContain("Zentrale");
});
