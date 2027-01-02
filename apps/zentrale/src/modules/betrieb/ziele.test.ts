import { describe, expect, it } from "vitest";
import { dienstEinfuegen, quelleEinfuegen, zweiBetreiber } from "../../testhilfen/betrieb.ts";
import { zielVerweise } from "./ziele.ts";

describe("zielVerweise", () => {
  it("names the operator's services and servers, in events and in the audit log, never another's", () => {
    const { db, schreibDb } = zweiBetreiber();
    for (const b of ["b1", "b2"]) {
      dienstEinfuegen(schreibDb, b, `d-${b}`, { name: `Wiki ${b}` });
      quelleEinfuegen(schreibDb, b, `q-${b}`);
    }
    const ziele = ["dienst:d-b1", "dienste:d-b1", "quelle:q-b1", "dienst:d-b2", "quelle:q-b2", "x"];
    expect([...zielVerweise(db, "b1", ziele)]).toEqual([
      ["dienst:d-b1", { art: "dienst", id: "d-b1", name: "Wiki b1" }],
      ["dienste:d-b1", { art: "dienst", id: "d-b1", name: "Wiki b1" }],
      ["quelle:q-b1", { art: "quelle", id: "q-b1", name: "Server q-b1" }],
    ]);
  });
});
