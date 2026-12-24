import { describe, expect, it } from "vitest";
import { darf, type Recht, ROLLEN, ROLLEN_ZUGRIFF, rollenVon } from "./rollen.ts";

/* Two roles: the owner may do everything; a member sees everything and changes nothing */
const LESEN: Recht[] = [
  "betreiber:lesen",
  "mitglieder:lesen",
  "audit:lesen",
  "dienste:lesen",
  "benachrichtigungen:lesen",
];
const SCHREIBEN: Recht[] = [
  "mitglieder:einladen",
  "mitglieder:rolle",
  "mitglieder:entfernen",
  "benachrichtigungen:schreiben",
  "dienste:schreiben",
];

describe("darf", () => {
  it("knows exactly two roles: owner and member", () => {
    expect([...ROLLEN]).toEqual(["inhaber", "mitglied"]);
  });

  it("lets the owner do everything", () => {
    for (const recht of [...LESEN, ...SCHREIBEN]) expect(darf("inhaber", recht), recht).toBe(true);
  });

  it("lets a member see everything", () => {
    for (const recht of LESEN) expect(darf("mitglied", recht), recht).toBe(true);
  });

  it("lets a member change nothing", () => {
    for (const recht of SCHREIBEN) expect(darf("mitglied", recht), recht).toBe(false);
  });

  it("knows the old roles technik and support no more", () => {
    for (const rolle of ["technik", "support"])
      for (const recht of [...LESEN, ...SCHREIBEN]) expect(darf(rolle, recht), rolle).toBe(false);
  });

  it("gives a member with several roles the rights of each", () => {
    expect(rollenVon("mitglied, inhaber")).toEqual(["mitglied", "inhaber"]);
    expect(darf("mitglied,inhaber", "mitglieder:einladen")).toBe(true);
  });

  it("refuses Better Auth's own roles and unknown ones", () => {
    for (const rolle of ["owner", "admin", "member", "", "inhaber2"])
      expect(darf(rolle, "betreiber:lesen"), rolle).toBe(false);
  });

  it("grants no role a right in Better Auth's own organization routes", () => {
    for (const rolle of ROLLEN)
      for (const anweisung of [
        { organization: ["update"] },
        { organization: ["delete"] },
        { member: ["create"] },
        { member: ["update"] },
        { member: ["delete"] },
        { invitation: ["create"] },
        { ac: ["read"] },
      ])
        expect(ROLLEN_ZUGRIFF[rolle].authorize(anweisung as never).success, rolle).toBe(false);
  });
});
