import { m, setLocale } from "@steuerzentrale/ui";
import { flush } from "solid-js";
import { benachrichtigungsQuelleEinsetzen } from "../daten/benachrichtigungen.ts";
import { dnsQuelleEinsetzen } from "../daten/dns.ts";
import { einstellungenQuelleEinsetzen } from "../daten/einstellungen.ts";
import { installationenQuelleEinsetzen } from "../daten/installationen.ts";
import { kundenQuelleEinsetzen } from "../daten/kunden.ts";
import { rollenQuelleEinsetzen } from "../daten/rolle.ts";
import { serverQuelleEinsetzen } from "../daten/server.ts";
import type { Rolle } from "../daten/typen.ts";
import { demoAppsQuelle } from "../demo/apps-quelle.ts";
import { demoBenachrichtigungen } from "../demo/benachrichtigungen.ts";
import { demoDns } from "../demo/dns.ts";
import { demoEinstellungenQuelle } from "../demo/einstellungen.ts";
import { demo } from "../demo/index.ts";
import { demoInstallationenQuelle } from "../demo/installationen-quelle.ts";
import { demoKunden } from "../demo/kunden-quelle.ts";
import { demoServerQuelle } from "../demo/server-quelle.ts";
import { warten } from "./test-dom.tsx";

// What the tests of the settings' save state (Issue #96) share: the demo sources and the readers
// of a card's status and alert

export const GESPEICHERT: string = m.speicher_gespeichert({}, { locale: "de" });
export const UNGESPEICHERT: string = m.speicher_ungespeichert({}, { locale: "de" });

export const rolle = (r: Rolle) =>
  rollenQuelleEinsetzen(async () => ({ ok: true, status: 200, daten: r }));

/** For beforeEach: every source of the settings is the demo, the role the owner's */
export const quellenEinsetzen = () => {
  setLocale("de", { reload: false });
  const kunden = demoKunden(demo.kunden, () => demo.jetzt);
  const server = demoServerQuelle(demo.server, () => demo.jetzt);
  kundenQuelleEinsetzen(kunden);
  serverQuelleEinsetzen(server);
  installationenQuelleEinsetzen(
    demoInstallationenQuelle({
      jetzt: () => demo.jetzt,
      kunden: kunden.liste,
      server: server.liste,
      manifest: demoAppsQuelle(() => demo.jetzt).manifest,
      betreiberWerte: [],
    }),
  );
  einstellungenQuelleEinsetzen(demoEinstellungenQuelle(demo));
  benachrichtigungsQuelleEinsetzen(demoBenachrichtigungen());
  dnsQuelleEinsetzen(demoDns());
  rolle("inhaber");
};

export const karte = (root: HTMLElement, titel: string) => {
  const k = [...root.querySelectorAll("section")].find(
    (s) => s.querySelector("h2")?.textContent === titel,
  );
  if (!k) throw new Error(`no card "${titel}"`);
  return k;
};
export const status = (k: ParentNode) => k.querySelector('[role="status"]');
export const alarm = (k: ParentNode) => k.querySelector('[role="alert"]:not(.hidden)');
export const absenden = async (k: ParentNode) => {
  flush();
  k.querySelector("form")?.requestSubmit();
  await warten();
};
