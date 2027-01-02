import type { Probe } from "@steuerzentrale/planung";
import { describe, expect, it } from "vitest";
import { dienstVerfuegbarkeit } from "../../db/schema.ts";
import { dienstEinfuegen, zweiBetreiber } from "../../testhilfen/betrieb.ts";
import { dienstAendern } from "../dienste/index.ts";
import { pruefungLesen } from "../dienste/lesen.ts";
import { AUSSEN_PRUEFUNG_MS, aussenPruefen, aussenSchleife, PARALLEL } from "./pruefen.ts";

const T = Date.UTC(2026, 10, 23, 12);
const gut: Probe = {
  dns: { ok: true, a: ["203.0.113.10"], aaaa: [] },
  tls: { ok: true, gueltigBis: T + 60 * 86_400_000 },
  http: { ok: true, status: 200, ms: 40 },
};

const umgebung = (sonde: (host: string, pfad: string) => Promise<Probe> = async () => gut) => {
  const { db, schreibDb } = zweiBetreiber();
  const log: string[] = [];
  return {
    db,
    schreibDb,
    log,
    deps: { db, schreibDb, sonde, now: () => T, log: (z: string) => log.push(z) },
  };
};

describe("aussenPruefen", () => {
  it("checks every operator's services at host and path, and keeps state, certificate and count", async () => {
    const gefragt: string[] = [];
    const u = umgebung(async (host, pfad) => {
      gefragt.push(host + pfad);
      return gut;
    });
    dienstEinfuegen(u.schreibDb, "b1", "d1");
    dienstEinfuegen(u.schreibDb, "b2", "d2");
    expect(await aussenPruefen(u.deps)).toBe(2);
    expect(gefragt.sort()).toEqual(["d1.example.org/health", "d2.example.org/health"]);
    expect(pruefungLesen(u.db, "b1", "d1")).toMatchObject({
      stand: { zustand: "gruen", geprueftAm: T },
      zertifikatBis: T + 60 * 86_400_000,
    });
    expect(u.db.select().from(dienstVerfuegbarkeit).all()).toHaveLength(2);
  });

  it("runs at most PARALLEL at a time, and one that throws stops no other", async () => {
    let offen = 0;
    let meiste = 0;
    const u = umgebung(async (host) => {
      offen += 1;
      meiste = Math.max(meiste, offen);
      await Bun.sleep(2);
      offen -= 1;
      if (host.startsWith("d0.")) throw new Error("kaputt");
      return gut;
    });
    for (let n = 0; n < 3 * PARALLEL; n += 1) dienstEinfuegen(u.schreibDb, "b1", `d${n}`);
    await aussenPruefen(u.deps);
    expect(meiste).toBe(PARALLEL);
    expect(u.log).toHaveLength(1);
    expect(u.db.select().from(dienstVerfuegbarkeit).all()).toHaveLength(3 * PARALLEL - 1);
  });

  it("drops the result of a service changed or removed while the check ran", async () => {
    const kontext = { betreiberId: "b1", akteur: "test", jetzt: T, grund: "Test" };
    const u = umgebung(async (host) => {
      const neu = host.startsWith("d1.") ? { name: "x", host: "neu.example.org", pfad: "/" } : null;
      dienstAendern(u.db, u.schreibDb, kontext, host.slice(0, 2), neu);
      return gut;
    });
    for (const id of ["d1", "d2"]) dienstEinfuegen(u.schreibDb, "b1", id);
    await aussenPruefen(u.deps);
    expect(u.db.select().from(dienstVerfuegbarkeit).all()).toEqual([]);
  });
});

describe("aussenSchleife", () => {
  it("leaves out a run while the last one is still going", async () => {
    const wartende: (() => void)[] = [];
    const u = umgebung(async () => {
      await new Promise<void>((fertig) => wartende.push(fertig));
      return gut;
    });
    dienstEinfuegen(u.schreibDb, "b1", "d1");
    let lauf = () => {};
    aussenSchleife(u.deps, (l, ms) => {
      expect(ms).toBe(AUSSEN_PRUEFUNG_MS);
      lauf = l;
    });
    lauf();
    lauf();
    expect(wartende).toHaveLength(1);
    wartende[0]?.();
    await Bun.sleep(5);
    lauf();
    expect(wartende).toHaveLength(2);
    wartende[1]?.();
    await Bun.sleep(5);
  });
});
