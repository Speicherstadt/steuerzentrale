import { setLocale } from "@steuerzentrale/ui";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  type InstallationenQuelle,
  type InstallationMitAuftraegen,
  installationenQuelleEinsetzen,
} from "../daten/installationen.ts";
import { kundenQuelleEinsetzen } from "../daten/kunden.ts";
import { rollenQuelleEinsetzen } from "../daten/rolle.ts";
import { serverQuelleEinsetzen } from "../daten/server.ts";
import type { Rolle } from "../daten/typen.ts";
import { demoAppsQuelle } from "../demo/apps-quelle.ts";
import { demo } from "../demo/index.ts";
import { demoInstallationenQuelle } from "../demo/installationen-quelle.ts";
import { demoKunden } from "../demo/kunden-quelle.ts";
import { demoServerQuelle } from "../demo/server-quelle.ts";
import { aufraeumen, dialog, knopf, oeffne, warten } from "./test-dom.tsx";

// The page of an app opens the dialog of an action the address names (?aktion=), never runs it,
// and says why when it may not; against the demo's sources, which answer as the Zentrale does
const rolle = (r: Rolle) =>
  rollenQuelleEinsetzen(async () => ({ ok: true, status: 200, daten: r }));

/** A demo installation whose app has no freeze window, so a restart is always allowed */
const ohneSperrzeit = (nach = 0) => {
  const frei = demo.apps.filter((a) => a.sperrzeiten.length === 0).map((a) => a.id);
  const alle = demo.installationen.filter((x) => frei.includes(x.app));
  const i = alle[nach];
  if (!i) throw new Error("no installation without a freeze window");
  return i.id;
};

let demoQuelle: InstallationenQuelle;

/** The demo's source, its answer for one installation changed: what its manifest or state says */
const mit = (aendern: (i: InstallationMitAuftraegen) => InstallationMitAuftraegen) =>
  installationenQuelleEinsetzen({
    ...demoQuelle,
    installation: async (id) => {
      const r = await demoQuelle.installation(id);
      return r.ok ? { ...r, daten: aendern(r.daten) } : r;
    },
  });

/** No demo app has a command for "nur lesen": this gives it one */
const mitNurLesen = () => mit((i) => ({ ...i, aktionen: { ...i.aktionen, nur_lesen: true } }));

beforeEach(() => {
  setLocale("de", { reload: false });
  const kunden = demoKunden(demo.kunden, () => demo.jetzt);
  const server = demoServerQuelle(demo.server, () => demo.jetzt);
  kundenQuelleEinsetzen(kunden);
  serverQuelleEinsetzen(server);
  demoQuelle = demoInstallationenQuelle({
    jetzt: () => demo.jetzt,
    kunden: kunden.liste,
    server: server.liste,
    manifest: demoAppsQuelle(() => demo.jetzt).manifest,
    betreiberWerte: [],
  });
  installationenQuelleEinsetzen(demoQuelle);
  rolle("inhaber");
});
afterEach(aufraeumen);

const offen = () => document.querySelector("dialog[open]");
const hinweis = (root: ParentNode) =>
  [...root.querySelectorAll("main [role=status]")].map((p) => p.textContent).join("");
const schliessen = async () => {
  (offen() as HTMLDialogElement | null)?.close();
  await warten();
};

describe("an action named in the address", () => {
  it("opens the dialog of the restart and takes the action out of the address", async () => {
    const { router } = await oeffne(`/apps/${ohneSperrzeit()}?tab=technik&aktion=neustart`);
    expect(dialog().querySelector("h2")?.textContent).toBe("Neustart");
    expect(router.state.location.search).toEqual({ tab: "technik" });
  });

  it("opens the log excerpt and 'nur lesen' as dialogs", async () => {
    mitNurLesen();
    await oeffne(`/apps/${ohneSperrzeit()}?aktion=log`);
    expect(dialog().querySelector("h2")?.textContent).toBe("Log-Auszug");
    aufraeumen();
    await oeffne(`/apps/${ohneSperrzeit()}?aktion=nur_lesen`);
    expect(dialog().querySelector("h2")?.textContent).toBe("Nur lesen");
  });

  it("refuses 'nur lesen' to a member with a sentence, and opens nothing", async () => {
    mitNurLesen();
    rolle("mitglied");
    const { root, router } = await oeffne(`/apps/${ohneSperrzeit()}?aktion=nur_lesen`);
    expect(offen()).toBeNull();
    expect(hinweis(root)).toBe("„Nur lesen“ darf nur der Inhaber.");
    expect(root.textContent).toContain("Aktion nicht möglich");
    expect(router.state.location.search).toEqual({});
  });

  it("says why an app that does not offer it or does not run cannot do it", async () => {
    mit((i) => ({ ...i, aktionen: { ...i.aktionen, neustart: false } }));
    const { root } = await oeffne(`/apps/${ohneSperrzeit()}?aktion=neustart`);
    expect(offen()).toBeNull();
    expect(hinweis(root)).toMatch(/^.+ · .+ bietet „Neustart“ nicht an\.$/);
    aufraeumen();

    mit((i) => ({ ...i, zustand: "wird_eingerichtet" }));
    const nicht = await oeffne(`/apps/${ohneSperrzeit()}?aktion=neustart`);
    expect(offen()).toBeNull();
    expect(hinweis(nicht.root)).toMatch(
      /Neustart geht nur, solange die App läuft\. .+ läuft gerade nicht\./,
    );
    expect(knopf(nicht.root, "Neustart")).toBeUndefined();
    expect(knopf(nicht.root, "Mehr …")).toBeUndefined();
  });

  it("ignores a value it does not know", async () => {
    const { root } = await oeffne(`/apps/${ohneSperrzeit()}?aktion=xyz`);
    expect(offen()).toBeNull();
    expect(hinweis(root)).toBe("");
  });
});

describe("an action named in the address, over time", () => {
  it("does not open again on Back, Forward or reloading", async () => {
    const id = ohneSperrzeit();
    const { router } = await oeffne("/");
    await router.navigate({ to: "/apps/$id", params: { id }, search: { aktion: "neustart" } });
    await warten();
    expect(dialog().querySelector("h2")?.textContent).toBe("Neustart");
    await schliessen();
    router.history.back();
    await warten();
    expect(router.state.location.pathname).toBe("/");
    router.history.forward();
    await warten();
    expect(router.state.location.pathname).toBe(`/apps/${id}`);
    expect(offen()).toBeNull();
    aufraeumen();
    await oeffne(`/apps/${id}`);
    expect(offen()).toBeNull();
  });

  it("opens the dialog of the app the address names, never the one it leaves", async () => {
    const a = ohneSperrzeit(0);
    const b = ohneSperrzeit(1);
    const { router } = await oeffne(`/apps/${a}`);
    await router.navigate({ to: "/apps/$id", params: { id: b }, search: { aktion: "neustart" } });
    await warten();
    const titel = dialog().querySelector("p")?.textContent ?? "";
    const kopf = document.querySelector("main h1")?.textContent ?? "";
    expect(kopf).not.toBe("");
    expect(titel).toContain(kopf.split(" · ")[0] ?? "");
    expect(document.querySelectorAll("dialog[open]")).toHaveLength(1);
  });

  it("drops the action when the app changes while the role is read", async () => {
    const a = ohneSperrzeit(0);
    const b = ohneSperrzeit(1);
    let weiter: () => void = () => {};
    const { router } = await oeffne(`/apps/${a}`);
    rollenQuelleEinsetzen(
      () =>
        new Promise((aufloesen) => {
          weiter = () => aufloesen({ ok: true, status: 200, daten: "inhaber" });
        }),
    );
    await router.navigate({ to: "/apps/$id", params: { id: a }, search: { aktion: "neustart" } });
    await warten();
    await router.navigate({ to: "/apps/$id", params: { id: b } });
    await warten();
    weiter();
    await warten();
    expect(offen()).toBeNull();
  });

  it("opens again for the same app and the same action, once it was closed", async () => {
    const id = ohneSperrzeit();
    const { router } = await oeffne(`/apps/${id}`);
    for (let n = 0; n < 2; n++) {
      await router.navigate({ to: "/apps/$id", params: { id }, search: { aktion: "neustart" } });
      await warten();
      expect(dialog().querySelector("h2")?.textContent).toBe("Neustart");
      await schliessen();
      expect(offen()).toBeNull();
    }
  });

  it("takes the note away once an action ran", async () => {
    mitNurLesen();
    rolle("mitglied");
    const { root } = await oeffne(`/apps/${ohneSperrzeit()}?aktion=nur_lesen`);
    expect(hinweis(root)).not.toBe("");
    knopf(root, "Neustart")?.click();
    await warten();
    dialog().querySelector("form")?.requestSubmit();
    await warten();
    expect(hinweis(root)).toBe("");
    expect(root.textContent).not.toContain("Aktion nicht möglich");
  });
});

describe("an action named in the address, when the app changes", () => {
  it("closes the dialog of an app when the page changes to another app", async () => {
    const a = ohneSperrzeit(0);
    const b = ohneSperrzeit(1);
    const { router } = await oeffne(`/apps/${a}?aktion=neustart`);
    expect(dialog().querySelector("h2")?.textContent).toBe("Neustart");
    await router.navigate({ to: "/apps/$id", params: { id: b } });
    await warten();
    expect(offen()).toBeNull();
  });

  it("takes the note of a refused action away when the page changes to another app", async () => {
    const a = ohneSperrzeit(0);
    const b = ohneSperrzeit(1);
    mit((i) =>
      i.installationId === a ? { ...i, aktionen: { ...i.aktionen, neustart: false } } : i,
    );
    const { root, router } = await oeffne(`/apps/${a}?aktion=neustart`);
    expect(hinweis(root)).toContain("bietet „Neustart“ nicht an");
    await router.navigate({ to: "/apps/$id", params: { id: b } });
    await warten();
    expect(hinweis(root)).toBe("");
  });
});
