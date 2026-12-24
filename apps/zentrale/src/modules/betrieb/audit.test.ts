import { describe, expect, it } from "vitest";
import { AUSGELASSEN_AB, inhaltZeigen } from "./audit.ts";

/* The audit log shows a secret or large field only as left out, whatever an entry holds */
describe("inhaltZeigen", () => {
  it("leaves out an encrypted value and a token's hash", () => {
    const roh = (zeile: Record<string, unknown>) => JSON.stringify({ art: "einfuegen", zeile });
    expect(inhaltZeigen("empfaenger:e1", roh({ geheim: "c1", name: "h" }))).toEqual({
      art: "einfuegen",
      zeile: { geheim: "[verschlüsselt]", name: "h" },
    });
    expect(inhaltZeigen("tokens:t1", roh({ hash: "ab12", zweck: "quelle" }))).toMatchObject({
      zeile: { hash: "[ausgelassen]", zweck: "quelle" },
    });
  });

  it("leaves out the values of a change the same way, and any long text", () => {
    const lang = "x".repeat(AUSGELASSEN_AB + 1);
    expect(
      inhaltZeigen(
        "dienste:d1",
        JSON.stringify({ art: "aendern", werte: { pfad: lang, name: "kurz" } }),
      ),
    ).toEqual({ art: "aendern", werte: { pfad: "[ausgelassen]", name: "kurz" } });
    expect(inhaltZeigen("x", JSON.stringify({ art: "y", frei: lang }))).toEqual({
      art: "y",
      frei: "[ausgelassen]",
    });
    expect(inhaltZeigen("x", "kein json")).toBe("[ausgelassen]");
  });
});
