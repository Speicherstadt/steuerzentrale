import { render } from "@solidjs/web";
import { setLocale } from "@steuerzentrale/ui";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { Speicher } from "./speicher.ts";
import { Speicherleiste } from "./speicherleiste.tsx";

const VARIABLE = "--speicherleiste-hoehe";
// the bar reads only these; the real `createSpeicher` needs the router
const speicher = {
  zustand: () => "gespeichert",
  geaendert: () => false,
  fehler: () => "",
  laeuft: () => false,
  verwerfen: () => {},
} as unknown as Speicher;

beforeEach(() => setLocale("de", { reload: false }));
afterEach(() => {
  document.body.innerHTML = "";
  document.documentElement.style.removeProperty(VARIABLE);
});

const einhaengen = () => {
  const wurzel = document.createElement("div");
  document.body.append(wurzel);
  const weg = render(() => <Speicherleiste speicher={speicher} />, wurzel);
  flush();
  return () => {
    weg();
    wurzel.remove();
  };
};

it("sets the height from the bar left, and removes it with the last bar", () => {
  const erste = einhaengen();
  const zweite = einhaengen();
  const leisten = document.querySelectorAll("[data-speicherleiste]");
  Object.defineProperty(leisten[1], "offsetHeight", { value: 77 }); // happy-dom lays nothing out
  document.documentElement.style.setProperty(VARIABLE, "120px"); // what the observer's callback sets
  erste();
  expect(document.documentElement.style.getPropertyValue(VARIABLE)).toBe("77px");
  zweite();
  expect(document.documentElement.style.getPropertyValue(VARIABLE)).toBe("");
});
