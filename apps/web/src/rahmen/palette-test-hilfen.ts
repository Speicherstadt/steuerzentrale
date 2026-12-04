import { setLocale } from "@steuerzentrale/ui";
import { afterEach, beforeEach, vi } from "vitest";
import {
  type InstallationenQuelle,
  installationenQuelleEinsetzen,
} from "../daten/installationen.ts";
import { type KundenQuelle, kundenQuelleEinsetzen } from "../daten/kunden.ts";
import { rollenQuelleEinsetzen } from "../daten/rolle.ts";
import { serverQuelleEinsetzen } from "../daten/server.ts";
import type { Rolle } from "../daten/typen.ts";
import { demoAppsQuelle } from "../demo/apps-quelle.ts";
import { demo } from "../demo/index.ts";
import { demoInstallationenQuelle } from "../demo/installationen-quelle.ts";
import { demoKunden } from "../demo/kunden-quelle.ts";
import { demoServerQuelle } from "../demo/server-quelle.ts";
import { aufraeumen, warten } from "../seiten/test-dom.tsx";

// What the tests of the palette share: the demo's sources, the key and the readers of the open
// palette. The palette sits in the shell, so these tests mount a whole page (../seiten/test-dom.tsx).
export const rolle = (r: Rolle) =>
  rollenQuelleEinsetzen(async () => ({ ok: true, status: 200, daten: r }));
export const schlaf = (ms: number) => new Promise((fertig) => setTimeout(fertig, ms));
export const plattform = (name: string) =>
  Object.defineProperty(navigator, "platform", { value: name, configurable: true });

/** The demo sources of the running test, made again before each */
export const stand = {} as { apps: InstallationenQuelle; kunden: KundenQuelle };

/** Registers the sources and the clean-up of each test; called once at the top of a test file */
export const einrichten = () => {
  beforeEach(() => {
    setLocale("de", { reload: false });
    plattform("Linux x86_64");
    stand.kunden = demoKunden(demo.kunden, () => demo.jetzt);
    const server = demoServerQuelle(demo.server, () => demo.jetzt);
    kundenQuelleEinsetzen(stand.kunden);
    serverQuelleEinsetzen(server);
    stand.apps = demoInstallationenQuelle({
      jetzt: () => demo.jetzt,
      kunden: stand.kunden.liste,
      server: server.liste,
      manifest: demoAppsQuelle(() => demo.jetzt).manifest,
      betreiberWerte: [],
    });
    installationenQuelleEinsetzen(stand.apps);
    rolle("inhaber");
  });
  afterEach(() => {
    aufraeumen();
    vi.restoreAllMocks();
  });
};

export const taste = (ziel: EventTarget, key: string, init: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  ziel.dispatchEvent(e);
  return e;
};
export const kuerzel = (init: KeyboardEventInit = { ctrlKey: true }) =>
  taste(document.body, "k", init);
export const feld = () =>
  document.querySelector<HTMLInputElement>('dialog[open] [role="combobox"]');
export const offen = () => document.querySelector("dialog[open]");
export const optionen = () => [
  ...document.querySelectorAll<HTMLElement>('dialog[open] [role="option"]'),
];
export const namen = () => optionen().map((o) => o.querySelector("span")?.textContent);
export const status = () =>
  document.querySelector('dialog[open] [role="status"]')?.textContent ?? "";
export const tippe = async (text: string) => {
  const f = feld();
  if (!f) throw new Error("palette is closed");
  f.value = text;
  f.dispatchEvent(new Event("input", { bubbles: true }));
  await warten();
};
/** Types, then waits for the manifests of the apps the query names to be read (150 ms of rest) */
export const suche = async (text: string) => {
  await tippe(text);
  await schlaf(300);
  await warten();
};
export const gewaehlt = () => optionen().filter((o) => o.getAttribute("aria-selected") === "true");
export const aktivId = () => feld()?.getAttribute("aria-activedescendant");
