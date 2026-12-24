import { setLocale } from "@steuerzentrale/ui";
import { beforeEach, describe, expect, it } from "vitest";
import type { InstallationAnsicht } from "../daten/installation-ansicht.ts";
import type { ServerAnsicht } from "../daten/server-ansicht.ts";
import type { Kunde } from "../daten/typen.ts";
import {
  aktionsKandidaten,
  angekommen,
  type Quellen,
  schluessel,
  suchen,
  zielAdresse,
} from "./palette-suche.ts";

beforeEach(() => setLocale("de", { reload: false }));

const app = (id: string, angaben: Partial<InstallationAnsicht> = {}) =>
  ({
    id,
    app: "haben",
    appName: "Haben",
    appIcon: "",
    kundeName: "Studio Lind",
    serverName: "Server 2",
    host: `${id}.lind.test`,
    version: "1.0.0",
    zustand: "laeuft",
    aktionen: { neustart: true, log_auszug: true, nur_lesen: true },
    ...angaben,
  }) as InstallationAnsicht;

const server = (id: string, name: string, host: string | null = null) =>
  ({ id, name, host }) as ServerAnsicht;

const kunde = (id: string, name: string, angaben: Partial<Kunde> = {}) =>
  ({
    id,
    name,
    kuerzel: id,
    kontakt: { name: "Petra Weber", email: "petra@weber.test", telefon: null },
    ...angaben,
  }) as Kunde;

const leer: Quellen = { apps: [], server: [], kunden: [] };
const finde = (q: Partial<Quellen>, frage: string, inhaber = true) =>
  suchen({ ...leer, ...q }, frage, inhaber);
const namen = (g: ReturnType<typeof suchen>, id: string) =>
  g.find((x) => x.id === id)?.treffer.map((t) => t.name) ?? [];

describe("schluessel", () => {
  it("writes both keys", () => {
    expect(schluessel("Übersicht")).toEqual({ de: "uebersicht", schlicht: "ubersicht" });
    expect(schluessel("Straße").de).toBe("strasse");
    expect(schluessel("Café").schlicht).toBe("cafe");
    expect(schluessel("  A   B ")).toEqual({ de: "a b", schlicht: "a b" });
    expect(schluessel("")).toEqual({ de: "", schlicht: "" });
    // decomposed: u + combining diaeresis gives the same keys as the single character
    expect(schluessel("Mu\u0308ller")).toEqual(schluessel("Müller"));
    expect(schluessel("Mu\u0308ller").de).toBe("mueller");
  });
});

describe("spellings", () => {
  const findet = (text: string, frage: string) =>
    namen(finde({ server: [server("s", text)] }, frage), "server").length === 1;

  it("finds a text by each way to write it", () => {
    for (const f of ["uebersicht", "ubersicht", "ÜBERSICHT", "übersicht"])
      expect(findet("Übersicht", f), f).toBe(true);
    for (const f of ["mueller", "muller", "MÜLLER"]) expect(findet("Müller", f), f).toBe(true);
    expect(findet("Straße", "strasse")).toBe(true);
    expect(findet("Café", "cafe")).toBe(true);
  });

  it("keeps the known limit of two keys: a plain 'ubersicht' misses 'Uebersicht'", () => {
    expect(findet("Uebersicht", "ubersicht")).toBe(false);
  });
});

describe("rank and order", () => {
  it("ranks start, word start, contains, other field", () => {
    const g = finde(
      {
        server: [
          server("4", "Alpha", "server.example"),
          server("3", "Hauptserver"),
          server("2", "Backup Server"),
          server("1", "Server 1"),
        ],
      },
      "server",
    );
    expect(namen(g, "server")).toEqual(["Server 1", "Backup Server", "Hauptserver", "Alpha"]);
  });

  it("needs every word, in any order", () => {
    const a = [app("a")];
    expect(namen(finde({ apps: a }, "lind haben"), "apps")).toEqual(["Haben"]);
    expect(namen(finde({ apps: a }, "haben lind"), "apps")).toEqual(["Haben"]);
    expect(namen(finde({ apps: a }, "lind xyz"), "apps")).toEqual([]);
  });

  it("sorts numbers as numbers, then by the additional text, then by the source", () => {
    const s = [server("a", "Server 10"), server("b", "Server 2")];
    expect(namen(finde({ server: s }, "server"), "server")).toEqual(["Server 2", "Server 10"]);
    const apps = [
      app("1", { kundeName: "Zeta", serverName: "S" }),
      app("2", { kundeName: "Alpha", serverName: "S" }),
      app("3", { kundeName: "Alpha", serverName: "S" }),
    ];
    const ids = finde({ apps }, "haben").flatMap((x) => x.treffer.map((t) => t.ziel));
    expect(ids).toEqual([
      { art: "app", id: "2" },
      { art: "app", id: "3" },
      { art: "app", id: "1" },
    ]);
  });
});

describe("limits", () => {
  it("shows 5 of each group and names the total", () => {
    const apps = Array.from({ length: 12 }, (_, i) => app(`a${i}`));
    const servers = Array.from({ length: 12 }, (_, i) => server(`s${i}`, `Haben ${i}`));
    const kunden = Array.from({ length: 12 }, (_, i) => kunde(`k${i}`, `Haben ${i}`));
    const g = finde({ apps, server: servers, kunden }, "haben");
    for (const id of ["apps", "server", "kunden"]) {
      const x = g.find((y) => y.id === id);
      expect(x?.treffer).toHaveLength(5);
      expect(x?.titel).toMatch(/: 5 von 12$/);
    }
  });

  it("shows the page Einstellungen with its seven sections whole", () => {
    const g = finde({}, "einstellungen");
    expect(g).toHaveLength(1);
    expect(g[0]?.treffer).toHaveLength(8);
    expect(g[0]?.titel).toBe("Seiten");
  });
});

describe("the empty query", () => {
  it("lists the eight areas in the order of the sidebar and nothing else", () => {
    for (const frage of ["", "   "]) {
      const g = finde(
        { apps: [app("a")], server: [server("s", "S")], kunden: [kunde("k", "K")] },
        frage,
      );
      expect(g).toHaveLength(1);
      expect(g[0]?.id).toBe("seiten");
      expect(g[0]?.treffer.map((t) => t.name)).toEqual([
        "Übersicht",
        "Apps",
        "Server",
        "Kunden",
        "Updates",
        "Katalog",
        "Protokoll",
        "Einstellungen",
      ]);
    }
  });
});

describe("the fields searched", () => {
  it("finds an app by app, customer, server and address, not by version", () => {
    const a = [
      app("a", { appName: "Belegt", kundeName: "Weber", serverName: "Nord", host: "x.test" }),
    ];
    for (const f of ["belegt", "weber", "nord", "x.test"])
      expect(namen(finde({ apps: a }, f), "apps"), f).toEqual(["Belegt"]);
    expect(finde({ apps: a }, "1.0.0").find((g) => g.id === "apps")).toBeUndefined();
  });

  it("finds a customer by name, contact, e-mail and short name", () => {
    const k = [
      kunde("lind-xyz", "Studio Lind", {
        kontakt: { name: "Anna", email: "a@b.test", telefon: null },
      }),
    ];
    for (const f of ["studio", "anna", "a@b.test", "lind-xyz"])
      expect(namen(finde({ kunden: k }, f), "kunden"), f).toEqual(["Studio Lind"]);
  });

  it("finds a server by name and address", () => {
    const s = [server("s", "Alpha", "mail.example")];
    expect(namen(finde({ server: s }, "alpha"), "server")).toEqual(["Alpha"]);
    expect(namen(finde({ server: s }, "mail.example"), "server")).toEqual(["Alpha"]);
  });

  it("finds a section by its title and by its line", () => {
    expect(namen(finde({}, "wohin gesichert"), "seiten")).toEqual(["Backup-Ziel"]);
  });
});

describe("pages", () => {
  it("leads a section to its address, 'Werte für Apps' to the page without one", () => {
    const backup = finde({}, "backup")[0]?.treffer[0];
    expect(backup?.name).toBe("Backup-Ziel");
    expect(backup?.zusatz).toBe("Einstellungen");
    expect(backup && zielAdresse(backup.ziel)).toBe("/einstellungen?tab=backup");
    const werte = finde({}, "werte")[0]?.treffer[0];
    expect(werte && zielAdresse(werte.ziel)).toBe("/einstellungen");
  });

  it("finds the five areas of a group by its name", () => {
    expect(namen(finde({}, "betrieb"), "seiten")).toEqual([
      "Apps",
      "Kunden",
      "Server",
      "Übersicht",
      "Updates",
    ]);
  });

  it("leaves removed installations out of the apps", () => {
    const a = [app("a", { zustand: "entfernt" }), app("b", { zustand: "wird_eingerichtet" })];
    expect(finde({ apps: a }, "haben")[0]?.treffer.map((t) => t.ziel)).toEqual([
      { art: "app", id: "b" },
    ]);
  });
});

describe("actions", () => {
  const apps = [
    app("a", { appName: "Haben", kundeName: "Lind" }),
    app("b", { appName: "Belegt", kundeName: "Lind" }),
    app("c", { appName: "Haben", kundeName: "Weber", zustand: "gescheitert" }),
    app("d", { appName: "Haben", kundeName: "Roth", zustand: "wird_eingerichtet" }),
    app("e", { appName: "Haben", kundeName: "Aust", zustand: "entfernt" }),
  ];
  const zeilen = (frage: string, inhaber = true, liste = apps) =>
    finde({ apps: liste }, frage, inhaber)
      .find((g) => g.id === "aktionen")
      ?.treffer.map((t) => `${t.name}|${t.zusatz}`) ?? [];

  it("needs a verb of the action and two characters", () => {
    expect(zeilen("haben")).toEqual([]);
    expect(zeilen("n")).toEqual([]);
    expect(zeilen("ne")).toEqual(["Neustart|Belegt · Lind", "Neustart|Haben · Lind"]);
  });

  it("narrows by the other words, by app and customer", () => {
    expect(zeilen("neustart haben")).toEqual(["Neustart|Haben · Lind"]);
    expect(zeilen("neustart weber")).toEqual([]);
    expect(zeilen("nur lesen")).toEqual(["Nur lesen|Belegt · Lind", "Nur lesen|Haben · Lind"]);
    expect(zeilen("log")).toEqual(["Log-Auszug|Belegt · Lind", "Log-Auszug|Haben · Lind"]);
  });

  it("only offers running apps, never one being set up, failed or removed", () => {
    const ids = aktionsKandidaten(apps, "neustart", true).map((k) => k.a.id);
    expect(ids.sort()).toEqual(["a", "b"]);
  });

  it("leaves out what the manifest or the role does not allow", () => {
    const nurLog = { neustart: false, log_auszug: true, nur_lesen: false };
    const liste = apps.map((a) => (a.id === "b" ? { ...a, aktionen: nurLog } : a));
    expect(zeilen("neustart", true, liste)).toEqual(["Neustart|Haben · Lind"]);
    expect(zeilen("nur lesen", true, liste)).toEqual(["Nur lesen|Haben · Lind"]);
    expect(zeilen("nur lesen", false, liste)).toEqual([]);
    expect(zeilen("neustart", false, liste)).toEqual(["Neustart|Haben · Lind"]);
    expect(zeilen("log", false, liste)).toHaveLength(2);
  });

  it("shows 5 at most, the best match first", () => {
    const viele = Array.from({ length: 12 }, (_, i) => app(`n${i}`, { kundeName: `K${i}` }));
    const g = finde({ apps: viele }, "neustart").find((x) => x.id === "aktionen");
    expect(g?.treffer.map((t) => t.zusatz)).toEqual([0, 1, 2, 3, 4].map((i) => `Haben · K${i}`));
    expect(g?.titel).toBe("Aktionen");
  });

  it("finds the action of any running app, however many others the query names (#110)", () => {
    const viele = Array.from({ length: 12 }, (_, i) =>
      app(`n${i}`, {
        kundeName: `K${i}`,
        aktionen: { neustart: i === 11, log_auszug: false, nur_lesen: false },
      }),
    );
    expect(zeilen("neustart", true, viele)).toEqual(["Neustart|Haben · K11"]);
  });

  it("leads to the page of the app with the action named", () => {
    const t = finde({ apps }, "neustart haben").find((g) => g.id === "aktionen")?.treffer[0];
    expect(t && zielAdresse(t.ziel)).toBe("/apps/a?aktion=neustart");
  });
});

describe("extreme input", () => {
  it("handles a long name, an emoji and characters of a regular expression", () => {
    const lang = "A".repeat(300);
    const g = finde({ server: [server("s", lang), server("t", "Rakete 🚀")] }, "rakete 🚀");
    expect(namen(g, "server")).toEqual(["Rakete 🚀"]);
    expect(namen(finde({ server: [server("s", lang)] }, "aaa"), "server")).toEqual([lang]);
    for (const f of ["(", ".*", "\\", "[", "a".repeat(100), "a".repeat(500)])
      expect(() => finde({ server: [server("s", lang)] }, f)).not.toThrow();
    expect(finde({ server: [server("s", "a.b")] }, ".*")).toEqual([]);
  });

  it("shows the e-mail of a customer without a contact name, and nothing without both", () => {
    const k = [
      kunde("1", "Eins", { kontakt: { name: "", email: "e@x.test", telefon: null } }),
      kunde("2", "Zwei", { kontakt: { name: "", email: "", telefon: null } }),
    ];
    const t = finde({ kunden: k }, "e").find((g) => g.id === "kunden")?.treffer;
    expect(t?.map((x) => x.zusatz)).toEqual(["e@x.test", ""]);
  });

  it("takes a server without an address", () => {
    expect(namen(finde({ server: [server("s", "Alpha", null)] }, "alpha"), "server")).toEqual([
      "Alpha",
    ]);
  });
});

describe("angekommen", () => {
  it("counts the target itself and a page below it, not another id that starts the same", () => {
    expect(angekommen("/apps/1", "/apps/1")).toBe(true);
    expect(angekommen("/apps/1/backups", "/apps/1")).toBe(true);
    expect(angekommen("/apps/12", "/apps/1")).toBe(false);
    expect(angekommen("/kunden/abc", "/kunden/ab")).toBe(false);
    expect(angekommen("/server", "/")).toBe(false);
    expect(angekommen("/", "/")).toBe(true);
  });
});
