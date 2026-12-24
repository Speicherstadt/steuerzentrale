import { describe, expect, it } from "vitest";
import {
  AUSSEN_FRIST_MS,
  type AussenStand,
  aussenBewerten,
  aussenFortschreiben,
  aussenJetzt,
  type Probe,
} from "./aussen.ts";

const T = Date.UTC(2026, 10, 23, 12);
const gut: Probe = {
  dns: { ok: true, a: ["203.0.113.10"], aaaa: ["2001:db8::10"] },
  tls: { ok: true, gueltigBis: T + 60 * 86_400_000 },
  http: { ok: true, status: 200, ms: 48 },
};

describe("aussenBewerten", () => {
  it("is green when the health path answers 200–399", () => {
    expect(aussenBewerten(gut)).toEqual({
      zustand: "gruen",
      grund: { code: "erreichbar", werte: { status: "200", ms: "48" } },
    });
    expect(aussenBewerten({ ...gut, http: { ok: true, status: 302, ms: 5 } }).zustand).toBe(
      "gruen",
    );
  });

  it.each<[string, Probe, unknown]>([
    [
      "an unknown name",
      { dns: { ok: false, fehler: "ENOTFOUND" } },
      { code: "dns", werte: { fehler: "ENOTFOUND" } },
    ],
    [
      "a bad certificate",
      { ...gut, tls: { ok: false, art: "zertifikat", fehler: "CERT_HAS_EXPIRED" } },
      { code: "zertifikat", werte: { fehler: "CERT_HAS_EXPIRED" } },
    ],
    [
      "no connection",
      { ...gut, tls: { ok: false, art: "netz", fehler: "ECONNREFUSED" } },
      { code: "verbindung", werte: { fehler: "ECONNREFUSED" } },
    ],
    [
      "another status",
      { ...gut, http: { ok: true, status: 503, ms: 12 } },
      { code: "health", werte: { status: "503" } },
    ],
    [
      "a request that failed",
      { ...gut, http: { ok: false, fehler: "Zeitlimit" } },
      { code: "verbindung", werte: { fehler: "Zeitlimit" } },
    ],
  ])("is red for %s, naming the first step that failed", (_name, probe, grund) => {
    expect(aussenBewerten(probe)).toEqual({ zustand: "rot", grund });
  });

  it("is red when a step's answer is missing, never green by default", () => {
    expect(aussenBewerten({ dns: gut.dns }).zustand).toBe("rot");
    const tls = { ok: true as const, gueltigBis: T + 86_400_000 };
    expect(aussenBewerten({ dns: gut.dns, tls }).zustand).toBe("rot");
  });

  it("keeps a long error short", () => {
    const r = aussenBewerten({ dns: { ok: false, fehler: "x".repeat(2000) } });
    expect(r.grund.werte.fehler).toHaveLength(500);
  });
});

const rot = {
  zustand: "rot" as const,
  grund: { code: "health" as const, werte: { status: "503" } },
};
const gruen = {
  zustand: "gruen" as const,
  grund: { code: "erreichbar" as const, werte: { status: "200", ms: "40" } },
};

describe("aussenFortschreiben", () => {
  it("keeps `seit` while the state holds and starts it anew on a change", () => {
    const erst = aussenFortschreiben(null, rot, T);
    expect(erst).toEqual({ ...rot, seit: T, geprueftAm: T });
    const dann = aussenFortschreiben(erst, rot, T + 60_000);
    expect(dann).toEqual({ ...rot, seit: T, geprueftAm: T + 60_000 });
    expect(aussenFortschreiben(dann, gruen, T + 120_000).seit).toBe(T + 120_000);
  });
});

describe("aussenJetzt", () => {
  it("is unknown once no check came for three minutes", () => {
    const stand: AussenStand = { ...gruen, seit: T, geprueftAm: T };
    expect(aussenJetzt(stand, T + AUSSEN_FRIST_MS - 1)).toBe(stand);
    expect(aussenJetzt(stand, T + AUSSEN_FRIST_MS)).toEqual({
      zustand: "unbekannt",
      grund: { code: "keine_pruefung", werte: {} },
      seit: T + AUSSEN_FRIST_MS,
      geprueftAm: T,
    });
  });
});
