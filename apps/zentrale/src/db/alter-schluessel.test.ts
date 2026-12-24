import { expect, it } from "vitest";
import { schreiben } from "../modules/audit/index.ts";
import { empfaengerAnlegen, empfaengerEntfernen } from "../modules/benachrichtigung/index.ts";
import { entschluesseln, rotieren } from "../modules/geheim/index.ts";
import { dateiInhalt } from "../testhilfen/betrieb.ts";
import { oeffneDatenbank } from "./oeffnen.ts";
import { testDatenbank, testSchluessel } from "./test-db.ts";

it("attack: after a rotation a leaked old key opens nothing in the file, removed recipients included", () => {
  const alt = testSchluessel(7);
  const neu = testSchluessel(9);
  const erst = testDatenbank({ aktuell: alt, alt: [] });
  const k = { betreiberId: "b1", akteur: "test", jetzt: 1, grund: "Test" };
  schreiben(erst.schreibDb, k, "test", (s) =>
    s.einfuegen("betreiber", { betreiberId: "b1", name: "b1", angelegtAm: 1 }),
  );
  const url = "https://chat.example.org/hooks/GEHEIMER-PFAD";
  empfaengerAnlegen(
    erst,
    k,
    { art: "webhook", url, schluessel: "s".repeat(43), abSchwere: "info" },
    "r1",
  );
  empfaengerEntfernen(erst, k, "r1");
  erst.schliessen();

  const beide = oeffneDatenbank(erst.pfad, 2, { aktuell: neu, alt: [alt] });
  rotieren(beide, 2);
  beide.schliessen();
  const roh = dateiInhalt(erst.pfad);
  const funde = [...roh.matchAll(new RegExp(`v1\\.${alt.id}\\.[A-Za-z0-9_-]+`, "g"))].map(
    (m) => m[0],
  );
  const klar = funde.map((w) => entschluesseln([alt], "empfaenger:b1:r1", w));
  expect(klar.filter((e) => e.ok)).toEqual([]);
  expect(roh.includes(`v1.${alt.id}.`)).toBe(false);
});
