import { describe, expect, it } from "vitest";
import { werteVon, zuruecksetzen } from "./speicher.ts";

const formular = () => {
  const f = document.createElement("form");
  f.innerHTML = `
    <input name="text" value="  abc  ">
    <input name="leer" value="   ">
    <input name="geheim" type="password">
    <input name="haken" type="checkbox">
    <input name="an" type="checkbox" checked>
    <select name="wahl"><option value="a">A</option><option value="b" selected>B</option></select>`;
  return f;
};
const feld = (f: HTMLFormElement, name: string) => f.elements.namedItem(name) as HTMLInputElement;

describe("werteVon", () => {
  it("trims, and leaves out empty fields and unchecked boxes", () => {
    expect(werteVon(formular())).toEqual({ text: "abc", an: "on", wahl: "b" });
  });
});

describe("zuruecksetzen", () => {
  it("writes text, password, select and checkboxes back to the saved fields", () => {
    const f = formular();
    const basis = { text: "gespeichert", an: "on", wahl: "a" };
    feld(f, "text").value = "neu";
    feld(f, "geheim").value = "x";
    feld(f, "haken").checked = true;
    feld(f, "an").checked = false;
    zuruecksetzen(f, basis);
    expect(feld(f, "text").value).toBe("gespeichert");
    expect(feld(f, "geheim").value).toBe("");
    expect(feld(f, "haken").checked).toBe(false);
    expect(feld(f, "an").checked).toBe(true);
    expect(feld(f, "wahl").value).toBe("a");
    expect(werteVon(f)).toEqual(basis);
  });
});
