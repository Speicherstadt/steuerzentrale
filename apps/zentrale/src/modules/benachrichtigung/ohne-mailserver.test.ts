import { afterEach, describe, expect, it } from "vitest";
import { zustellungen } from "../../db/schema.ts";
import {
  benachrichtigungsUmgebung,
  ereignisSchreiben,
  smtpBei,
} from "../../testhilfen/benachrichtigung.ts";
import { smtpNachbau } from "../../testhilfen/smtp.ts";

/* What docs/benachrichtigungen.md promises about mail */
const stopper: (() => void)[] = [];
afterEach(() => {
  for (const stoppen of stopper.splice(0)) stoppen();
});

describe("a mail without a mail server", () => {
  it("waits until one is set, also a day later", async () => {
    const smtp = await smtpNachbau();
    stopper.push(smtp.stoppen);
    const u = benachrichtigungsUmgebung();
    u.empfaenger("b1", { art: "mail", adresse: "betrieb@betreiber.test", abSchwere: "info" });
    ereignisSchreiben(u.schreibDb, "b1", { zeitpunkt: u.uhr.ms, art: "x", schwere: "fehler" });
    for (let stunde = 0; stunde < 24; stunde += 1) {
      await u.lauf();
      u.uhr.ms += 3_600_000;
    }
    expect(u.db.select().from(zustellungen).all()[0]?.zustand).toBe("wartet");
    u.einstellen("b1", { smtp: smtpBei(smtp.port), ruhezeit: null });
    await u.lauf();
    expect(smtp.empfangen).toHaveLength(1);
  });
});
