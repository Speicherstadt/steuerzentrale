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
  stand,
  status,
  taste,
  tippe,
} from "./palette-test-hilfen.ts";

// The palette in the shell: the actions it offers, and that a hit for one writes nothing.
einrichten();

/** No demo app has a command for "nur lesen": this gives one to each */
const mitNurLesen = () =>
  installationenQuelleEinsetzen({
    ...stand.apps,
    liste: async () => {
      const r = await stand.apps.liste();
      if (!r.ok) return r;
      const daten = r.daten.map((i) => ({ ...i, aktionen: { ...i.aktionen, nur_lesen: true } }));
      return { ...r, daten };
    },
  });

describe("actions", () => {
  it("offers the restart for a running app that the query names", async () => {
    await oeffne("/");
    kuerzel();
    await tippe("neustart");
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
    await tippe("nur lesen");
    expect(namen()).toContain("Nur lesen");
    kuerzel();
    rolle("mitglied");
    kuerzel();
    await tippe("nur lesen");
    expect(namen()).not.toContain("Nur lesen");
    await tippe("neustart");
    expect(namen()).toContain("Neustart");
    await tippe("log");
    expect(namen()).toContain("Log-Auszug");
  });

  it("takes the actions from the list, without a request for an app (#110)", async () => {
    await oeffne("/");
    const einzeln = vi.spyOn(installationenQuelle(), "installation");
    kuerzel();
    await tippe("neustart");
    expect(namen()).toContain("Neustart");
    await tippe("log");
    expect(namen()).toContain("Log-Auszug");
    expect(einzeln).not.toHaveBeenCalled();
  });

  it("writes nothing for a hit: the dialog of the page opens, and only 'Ausführen' makes the job", async () => {
    const { router } = await oeffne("/");
    const schreiben = vi.spyOn(installationenQuelle(), "aktion");
    kuerzel();
    const kunde = demo.kunden.find((k) => k.id === "atelier-nord")?.name ?? "";
    await tippe(`neustart ${kunde}`);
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

describe("the role", () => {
  it("does not say 'Keine Treffer' for an action while the role is still read", async () => {
    mitNurLesen();
    let antworten: () => void = () => {};
    await oeffne("/");
    rollenQuelleEinsetzen(
      () =>
        new Promise((fertig) => {
          antworten = () => fertig({ ok: true, status: 200, daten: "inhaber" });
        }),
    );
    kuerzel();
    await tippe("nur lesen");
    expect(namen()).toEqual([]);
    expect(status()).not.toContain("Keine Treffer");
    expect(feld()?.getAttribute("aria-busy")).toBe("true");
    antworten();
    await warten();
    expect(namen()).toContain("Nur lesen");
    expect(feld()?.getAttribute("aria-busy")).toBeNull();
  });
});

describe("closing", () => {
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
    await tippe("nur lesen");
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
    await tippe("nur lesen");
    expect(namen()).toContain("Nur lesen");
    kuerzel();
    kuerzel();
    await tippe("nur lesen");
    expect(lesungen).toBe(2);
    expect(namen()).not.toContain("Nur lesen");
  });

  it("forgets the results when it closes", async () => {
    const name = demo.kunden[0]?.name ?? "";
    await oeffne("/");
    kuerzel();
    await tippe(name);
    const palette = feld()?.closest("dialog");
    expect(palette?.textContent).toContain(name);
    kuerzel();
    await warten();
    expect(palette?.textContent).not.toContain(name);
  });
});
