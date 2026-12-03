import { describe, expect, it, vi } from "vitest";
import { installationenQuelle, installationenQuelleEinsetzen } from "../daten/installationen.ts";
import { rollenQuelleEinsetzen } from "../daten/rolle.ts";
import { demo } from "../demo/index.ts";
import { dialog, knopf, oeffne, warten } from "../seiten/test-dom.tsx";
import {
  einrichten,
  feld,
  kuerzel,
  namen,
  rolle,
  schlaf,
  stand,
  suche,
  taste,
  tippe,
} from "./palette-test-hilfen.ts";

// The palette in the shell: the actions it offers, and that a hit for one writes nothing.
einrichten();

/** No demo app has a command for "nur lesen": this gives one to each */
const mitNurLesen = () =>
  installationenQuelleEinsetzen({
    ...stand.apps,
    installation: async (id) => {
      const r = await stand.apps.installation(id);
      return r.ok
        ? { ...r, daten: { ...r.daten, aktionen: { ...r.daten.aktionen, nur_lesen: true } } }
        : r;
    },
  });

describe("actions", () => {
  it("offers the restart for a running app that the query names", async () => {
    await oeffne("/");
    kuerzel();
    await suche("neustart");
    const gruppe = [...document.querySelectorAll('dialog[open] [role="group"]')].find((g) =>
      g.textContent?.startsWith("Aktionen"),
    );
    expect(gruppe).toBeDefined();
    expect(gruppe?.querySelectorAll('[role="option"]').length).toBeGreaterThan(0);
    expect(gruppe?.textContent).toContain("Neustart");
  });

  it("offers 'Nur lesen' to the owner and never to a member", async () => {
    mitNurLesen();
    await oeffne("/");
    kuerzel();
    await suche("nur lesen");
    expect(namen()).toContain("Nur lesen");
    kuerzel();
    rolle("mitglied");
    kuerzel();
    await suche("nur lesen");
    expect(namen()).not.toContain("Nur lesen");
    await suche("neustart");
    expect(namen()).toContain("Neustart");
    await suche("log");
    expect(namen()).toContain("Log-Auszug");
  });

  it("asks each app's manifest once while open, and again after reopening", async () => {
    const gelesen: string[] = [];
    installationenQuelleEinsetzen({
      ...stand.apps,
      installation: (id) => {
        gelesen.push(id);
        return stand.apps.installation(id);
      },
    });
    await oeffne("/");
    kuerzel();
    await warten();
    const davor = gelesen.length;
    await suche("neustart");
    const erst = gelesen.length - davor;
    expect(erst).toBeGreaterThan(0);
    expect(erst).toBeLessThanOrEqual(8);
    await suche("neustar");
    expect(gelesen).toHaveLength(davor + erst);
    kuerzel();
    kuerzel();
    await suche("neustart");
    expect(gelesen.length - davor).toBeGreaterThanOrEqual(2 * erst);
  });

  it("writes nothing for a hit: the dialog of the page opens, and only 'Ausführen' makes the job", async () => {
    const { router } = await oeffne("/");
    const schreiben = vi.spyOn(installationenQuelle(), "aktion");
    kuerzel();
    const kunde = demo.kunden.find((k) => k.id === "atelier-nord")?.name ?? "";
    await suche(`neustart ${kunde}`);
    expect(namen()[0]).toBe("Neustart");
    taste(feld() as HTMLElement, "Enter");
    await warten();
    expect(router.state.location.pathname).toMatch(/^\/apps\//);
    expect(router.state.location.search).toEqual({});
    expect(dialog().querySelector("h2")?.textContent).toBe("Neustart");
    expect(schreiben).not.toHaveBeenCalled();
    knopf(dialog(), "Abbrechen")?.click();
    await warten();
    expect(schreiben).not.toHaveBeenCalled();
    knopf(document.body, "Neustart")?.click();
    await warten();
    dialog().querySelector("form")?.requestSubmit();
    await warten();
    expect(schreiben).toHaveBeenCalledTimes(1);
  });
});

describe("closing", () => {
  it("reads no manifest after closing, when the typing had not rested yet", async () => {
    const gelesen: string[] = [];
    installationenQuelleEinsetzen({
      ...stand.apps,
      installation: (id) => {
        gelesen.push(id);
        return stand.apps.installation(id);
      },
    });
    await oeffne("/");
    kuerzel();
    await warten();
    const davor = gelesen.length;
    await tippe("neustart");
    kuerzel();
    await schlaf(400);
    await warten();
    expect(gelesen).toHaveLength(davor);
  });

  it("does not offer a role from a late answer of an earlier opening", async () => {
    mitNurLesen();
    let spaet: (r: { ok: true; status: number; daten: "inhaber" }) => void = () => {};
    let lesungen = 0;
    rollenQuelleEinsetzen(() =>
      ++lesungen === 1
        ? new Promise((fertig) => {
            spaet = fertig;
          })
        : Promise.resolve({ ok: true, status: 200, daten: "mitglied" }),
    );
    await oeffne("/");
    kuerzel();
    await warten();
    kuerzel();
    kuerzel();
    await warten();
    expect(lesungen).toBe(2);
    spaet({ ok: true, status: 200, daten: "inhaber" });
    await warten();
    await suche("nur lesen");
    expect(namen()).not.toContain("Nur lesen");
  });

  it("does not keep the owner role while the role of a new opening is still read", async () => {
    mitNurLesen();
    let lesungen = 0;
    rollenQuelleEinsetzen(() =>
      ++lesungen === 1
        ? Promise.resolve({ ok: true, status: 200, daten: "inhaber" })
        : new Promise(() => {}),
    );
    await oeffne("/");
    kuerzel();
    await suche("nur lesen");
    expect(namen()).toContain("Nur lesen");
    kuerzel();
    kuerzel();
    await suche("nur lesen");
    expect(lesungen).toBe(2);
    expect(namen()).not.toContain("Nur lesen");
  });

  it("forgets the results when it closes", async () => {
    const name = demo.kunden[0]?.name ?? "";
    await oeffne("/");
    kuerzel();
    await suche(name);
    const palette = feld()?.closest("dialog");
    expect(palette?.textContent).toContain(name);
    kuerzel();
    await warten();
    expect(palette?.textContent).not.toContain(name);
  });
});
