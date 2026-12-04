import { setLocale } from "@steuerzentrale/ui";
import { createRoot, createSignal, flush } from "solid-js";
import { beforeEach, describe, expect, it } from "vitest";
import type { InstallationsAktion } from "../daten/installationen.ts";
import type { Einzelansicht } from "../daten/installationen-laden.ts";
import { rollenQuelleEinsetzen } from "../daten/rolle.ts";
import type { Rolle } from "../daten/typen.ts";
import {
  ADRESSAKTIONEN,
  type Adressaktion,
  ablehnung,
  createAdressaktion,
  erlaubteAktionen,
} from "./aktion-adresse.ts";
import { mehrEintraege } from "./app-mehr.tsx";

beforeEach(() => setLocale("de", { reload: false }));

const ZUSTAENDE = ["laeuft", "wird_eingerichtet", "gescheitert", "entfernt"];
const JANEIN = [true, false];
const manifest = (n: boolean, l: boolean, o: boolean): Record<InstallationsAktion, boolean> => ({
  neustart: n,
  log_auszug: l,
  nur_lesen: o,
});

describe("ablehnung", () => {
  it("decides by state, manifest and role, in this order of reasons", () => {
    for (const zustand of ZUSTAENDE)
      for (const aktion of ADRESSAKTIONEN)
        for (const angeboten of JANEIN)
          for (const inhaber of JANEIN) {
            const aktionen = manifest(angeboten, angeboten, angeboten);
            const erwartet =
              zustand !== "laeuft"
                ? "laeuft_nicht"
                : !angeboten
                  ? "nicht_angeboten"
                  : aktion === "nur_lesen" && !inhaber
                    ? "kein_recht"
                    : undefined;
            expect(ablehnung({ zustand, aktionen }, aktion, inhaber)).toBe(erwartet);
          }
  });

  it("names the true reason to a member: the manifest does not offer 'nur lesen'", () => {
    const a = { zustand: "laeuft", aktionen: manifest(true, true, false) };
    expect(ablehnung(a, "nur_lesen", false)).toBe("nicht_angeboten");
  });

  it("lists the allowed actions in their order", () => {
    const a = { zustand: "laeuft", aktionen: manifest(true, true, true) };
    expect(erlaubteAktionen(a, true)).toEqual(["neustart", "log", "nur_lesen"]);
    expect(erlaubteAktionen(a, false)).toEqual(["neustart", "log"]);
    expect(erlaubteAktionen({ ...a, zustand: "gescheitert" }, true)).toEqual([]);
  });
});

describe("the same rule as the page", () => {
  it("offers 'Mehr …' and the head exactly what ablehnung allows", () => {
    for (const log of JANEIN)
      for (const lesen of JANEIN)
        for (const neustart of JANEIN)
          for (const recht of JANEIN) {
            const aktionen = manifest(neustart, log, lesen);
            const a = { zustand: "laeuft", aktionen };
            const menue = mehrEintraege({ aktionen, recht, backup: false, pruef: false });
            expect(menue.includes("log")).toBe(ablehnung(a, "log", recht) === undefined);
            expect(menue.includes("nur_lesen")).toBe(
              ablehnung(a, "nur_lesen", recht) === undefined,
            );
            // the button "Neustart" shows where the manifest offers it, whatever the role
            expect(aktionen.neustart).toBe(ablehnung(a, "neustart", recht) === undefined);
          }
  });
});

const einzel = (id: string, zustand = "laeuft", aktionen = manifest(true, true, true)) =>
  ({ id, zustand, aktionen }) as unknown as Einzelansicht;

const rolle = (r: Rolle) =>
  rollenQuelleEinsetzen(async () => ({ ok: true, status: 200, daten: r }));

const fertig = async () => {
  for (let i = 0; i < 4; i++) {
    await new Promise((f) => setTimeout(f, 0));
    flush();
  }
};

/** createAdressaktion on signals the test sets, with a spy for the cleaning of the address */
const aufbau = (anfang: Adressaktion | undefined, a = einzel("x")) => {
  const [aktion, setAktion] = createSignal<Adressaktion | undefined>(anfang);
  const [id, setId] = createSignal("x");
  const [ansicht, setAnsicht] = createSignal(a);
  let bereinigt = 0;
  const r = createAdressaktion({
    a: ansicht,
    id,
    aktion,
    bereinigen: () => {
      bereinigt++;
      setAktion(undefined);
    },
  });
  return { r, setAktion, setId, setAnsicht, bereinigt: () => bereinigt };
};

describe("createAdressaktion", () => {
  it("starts an allowed action once and cleans the address", async () => {
    rolle("inhaber");
    await createRoot(async (dispose) => {
      const t = aufbau("neustart");
      await fertig();
      expect(t.r.start()).toBe("neustart");
      expect(t.r.abgelehnt()).toBeUndefined();
      expect(t.bereinigt()).toBe(1);
      dispose();
    });
  });

  it("refuses with the reason, starts nothing and still cleans the address", async () => {
    rolle("mitglied");
    await createRoot(async (dispose) => {
      const t = aufbau("nur_lesen");
      await fertig();
      expect(t.r.start()).toBeUndefined();
      expect(t.r.abgelehnt()).toEqual({ aktion: "nur_lesen", grund: "kein_recht" });
      expect(t.bereinigt()).toBe(1);
      t.r.vergessen();
      flush();
      expect(t.r.abgelehnt()).toBeUndefined();
      dispose();
    });
  });

  it("does nothing without a value", async () => {
    rolle("inhaber");
    await createRoot(async (dispose) => {
      const t = aufbau(undefined);
      await fertig();
      expect(t.r.start()).toBeUndefined();
      expect(t.r.abgelehnt()).toBeUndefined();
      expect(t.bereinigt()).toBe(0);
      dispose();
    });
  });

  it("does nothing while the view still shows another app", async () => {
    rolle("inhaber");
    await createRoot(async (dispose) => {
      const t = aufbau("neustart");
      await fertig();
      t.r.verbraucht();
      flush();
      t.setId("y");
      t.setAktion("neustart");
      await fertig();
      expect(t.bereinigt()).toBe(1);
      expect(t.r.start()).toBeUndefined();
      // the view of the new app arrives: now it reacts
      t.setAnsicht(einzel("y"));
      await fertig();
      expect(t.bereinigt()).toBe(2);
      expect(t.r.start()).toBe("neustart");
      dispose();
    });
  });

  it("opens again for the same value set a second time", async () => {
    rolle("inhaber");
    await createRoot(async (dispose) => {
      const t = aufbau("log");
      await fertig();
      expect(t.r.start()).toBe("log");
      t.r.verbraucht();
      flush();
      t.setAktion("log");
      await fertig();
      expect(t.r.start()).toBe("log");
      expect(t.bereinigt()).toBe(2);
      dispose();
    });
  });
});
