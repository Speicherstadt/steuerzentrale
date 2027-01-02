import { afterEach, describe, expect, it } from "vitest";
import { benachrichtigungsUmgebung, ereignisSchreiben } from "../../testhilfen/benachrichtigung.ts";
import { webhookEmpfaenger } from "../../testhilfen/webhook.ts";
import { behobeneArt } from "./zuordnen.ts";

const SCHLUESSEL = "empfaenger-schluessel-0123456789abcdef01234567";

const stopper: (() => unknown)[] = [];
afterEach(async () => {
  for (const s of stopper.splice(0)) await s();
});

describe("behobeneArt", () => {
  it("names what a fix fixes: `<art>_behoben`", () => {
    expect(behobeneArt("stoerung_behoben")).toBe("stoerung");
    expect(behobeneArt("sicherung_behoben")).toBe("sicherung");
    expect(behobeneArt("stoerung")).toBeUndefined();
    expect(behobeneArt("backup_gelungen")).toBeUndefined();
  });
});

describe("a fix", () => {
  it("goes out with the severity of its fault, to whoever heard of it", async () => {
    const u = benachrichtigungsUmgebung();
    const nurWarnungen = webhookEmpfaenger(SCHLUESSEL, { jetzt: () => u.uhr.ms });
    stopper.push(nurWarnungen.stoppen);
    u.empfaenger("b1", {
      art: "webhook",
      url: nurWarnungen.url(),
      schluessel: SCHLUESSEL,
      abSchwere: "warn",
    });
    const t = u.uhr.ms;
    const ziel = "dienst:d1";
    ereignisSchreiben(u.schreibDb, "b1", {
      zeitpunkt: t,
      art: "stoerung",
      schwere: "warn",
      ziel,
    });
    ereignisSchreiben(u.schreibDb, "b1", {
      zeitpunkt: t + 1,
      art: "stoerung_behoben",
      schwere: "info",
      ziel,
    });
    // one at another service, without a fault before, stays a hint below the threshold
    ereignisSchreiben(u.schreibDb, "b1", {
      zeitpunkt: t + 2,
      art: "stoerung_behoben",
      schwere: "info",
      ziel: "dienst:d2",
    });
    u.uhr.ms = t + 10;
    await u.lauf();
    const empfangen = nurWarnungen.empfangen.map((x) => JSON.parse(x.body));
    expect(empfangen.map((b) => b.ereignis.art).sort()).toEqual(["stoerung", "stoerung_behoben"]);
    expect(empfangen.find((b) => b.ereignis.art === "stoerung_behoben")?.text).toBe(
      "[Behoben] stoerung_behoben auf s1",
    );
  });
});
