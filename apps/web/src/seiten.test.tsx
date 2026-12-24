import { setLocale } from "@steuerzentrale/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiZentrale, type Uebersicht, zentraleEinsetzen } from "./daten/zentrale.ts";
import { demoZentrale } from "./demo/zentrale.ts";
import {
  aufraeumen,
  demoEinsetzen,
  dialog,
  eintragen,
  feld,
  knopf,
  oeffne,
  warten,
} from "./seiten/test-dom.tsx";

// The pages in the router with the demo as their source
beforeEach(() => {
  setLocale("de", { reload: false });
  demoEinsetzen();
  // The pages of the sign-in ask the Zentrale; here no one is signed in
  vi.stubGlobal("fetch", async () =>
    Response.json({ fehler: "nicht_angemeldet" }, { status: 401 }),
  );
});
afterEach(() => {
  aufraeumen();
  vi.unstubAllGlobals();
});

// Every route once on Solid's dev build: a 1.x-style read or write fails here (vitest.solid-diagnostics.ts)
const ALLE = [
  ["/", "Übersicht"],
  ["/dienste/atelier-nord", "Atelier Nord"],
  ["/protokoll", "Protokoll"],
  ["/protokoll?tab=aenderungen", "Protokoll"],
  ["/einstellungen", "Einstellungen"],
  ["/einstellungen?tab=konten", "Einstellungen"],
  ["/einstellungen?tab=darstellung", "Einstellungen"],
  ["/anmelden", "Anmelden"],
  ["/einrichtung", "Zweiter Faktor"],
  ["/einladung", "Einladung"],
  ["/erster-inhaber", "Zentrale einrichten"],
] as const;

const zeilen = (root: ParentNode, tabelle: string) =>
  [...root.querySelectorAll(`section[aria-label="${tabelle}"] tbody tr`)].map(
    (z) => z.textContent ?? "",
  );

describe("every page", () => {
  it.each(ALLE)("%s renders its heading", async (pfad, titel) => {
    const { root } = await oeffne(pfad);
    await vi.waitFor(() => expect(root.querySelector("main h1")?.textContent).toBe(titel));
  });

  it("of the sign-in stands outside the shell, a page of the shell inside it", async () => {
    expect((await oeffne("/anmelden")).root.querySelector("aside")).toBeNull();
    aufraeumen();
    const { root } = await oeffne("/protokoll");
    expect(root.querySelector("aside")?.textContent).toContain("Beispiel-Hosting");
    expect(root.querySelector('aside [aria-current="page"]')?.textContent).toBe("Protokoll");
  });
});

describe("the overview", () => {
  it("names what needs someone, the fault first, each leading to what it is about", async () => {
    const { root } = await oeffne("/");
    expect(root.querySelector("main h2")?.textContent).toBe("4 Dinge brauchen dich");
    const befunde = [...root.querySelectorAll("main ul.divide-y > li")].filter((li) =>
      li.querySelector("svg[aria-label]"),
    );
    expect(befunde.map((li) => li.querySelector("svg")?.getAttribute("aria-label"))).toEqual([
      "Störung",
      "Warnung",
      "Warnung",
      "Warnung",
    ]);
    const ziele = befunde.map((li) => li.querySelector("a")?.getAttribute("href"));
    expect(ziele[0]).toBe("/dienste/atelier-nord");
    expect(ziele).toContain("/einstellungen?tab=server");
  });

  it("lists every service, the disturbed first, and every server with its checks", async () => {
    const { root } = await oeffne("/");
    const dienste = zeilen(root, "Dienste");
    expect(dienste).toHaveLength(7);
    expect(dienste[0]).toContain("Atelier Nord");
    expect(dienste[0]).toContain("Antwortet mit HTTP 503");
    expect(dienste.find((z) => z.includes("Buchladen"))).toMatch(
      /Erreichbar.*Server 1.*0\.19\.1.*vor 7 h.*1,6 GB.*99,98 %/,
    );
    expect(dienste.find((z) => z.includes("Tischlerei"))).toContain("Gesperrt");
    expect(zeilen(root, "Server")[0]).toContain("Bitte prüfen");
  });

  it("says that all is well, and how services get here when there is none", async () => {
    const leer: Uebersicht = { befunde: [], dienste: [], quellen: [] };
    zentraleEinsetzen(demoZentrale(leer));
    const { root } = await oeffne("/");
    expect(root.querySelector("main h2")?.textContent).toBe("Alles läuft");
    expect(root.textContent).toContain("Noch kein Dienst.");
    expect(root.textContent).not.toContain("Was braucht dich");
  });

  it("reads itself anew every minute", async () => {
    let gelesen = 0;
    let takt = () => {};
    vi.stubGlobal("setInterval", (fn: () => void, ms: number) => {
      if (ms === 60_000) takt = fn;
      return 0;
    });
    const demo = demoZentrale();
    zentraleEinsetzen({
      ...demo,
      uebersicht: () => {
        gelesen += 1;
        return demo.uebersicht();
      },
    });
    const { root } = await oeffne("/");
    expect(gelesen).toBe(1);
    takt();
    await warten();
    expect(gelesen).toBe(2);
    expect(zeilen(root, "Dienste")).toHaveLength(7);
  });

  it("shows no demo beside a Zentrale that refuses", async () => {
    zentraleEinsetzen(apiZentrale);
    const { root } = await oeffne("/");
    expect(root.querySelector("main [role=alert]")?.textContent).not.toBe("");
    expect(root.textContent).not.toContain("Atelier");
    expect(root.textContent).not.toContain("Alles läuft");
  });
});

describe("a service", () => {
  it("its server reports has no buttons to change it", async () => {
    const { root } = await oeffne("/dienste/buchladen");
    expect(root.textContent).toContain("Diesen Dienst meldet sein Server.");
    expect(knopf(root, "Ändern")).toBeUndefined();
    expect(root.textContent).toContain("November 2026");
  });

  it("entered by hand is added, changed and removed", async () => {
    const { root, router } = await oeffne("/");
    knopf(root, "Dienst beobachten")?.click();
    await warten();
    eintragen("Name", "Status");
    eintragen("Adresse", "https://status.example.org");
    knopf(dialog(), "Beobachten")?.click();
    await warten();
    expect(zeilen(root, "Dienste")).toHaveLength(8);
    await router.navigate({ to: "/dienste/$id", params: { id: "demo-8" } });
    await warten();
    knopf(root, "Ändern")?.click();
    await warten();
    expect(feld<HTMLInputElement>("Adresse").value).toBe("https://status.example.org");
    eintragen("Name", "Statusseite");
    knopf(dialog(), "Speichern")?.click();
    await warten();
    expect(root.querySelector("main h1")?.textContent).toBe("Statusseite");
    knopf(root, "Entfernen")?.click();
    await warten();
    knopf(dialog(), "Entfernen")?.click();
    await warten();
    expect(router.state.location.pathname).toBe("/");
    expect(zeilen(root, "Dienste")).toHaveLength(7);
  });

  it("that does not exist says so", async () => {
    const { root } = await oeffne("/dienste/fehlt");
    expect(root.querySelector("main h1")?.textContent).toBe("Nicht gefunden");
  });
});

describe("the servers in the settings", () => {
  it("show a new server's token once", async () => {
    const { root } = await oeffne("/einstellungen");
    knopf(root, "Server hinzufügen")?.click();
    await warten();
    eintragen("Name", "Server 3");
    knopf(dialog(), "Hinzufügen")?.click();
    await warten();
    expect(feld<HTMLInputElement>("Token").value).toBe("demo-token-demo-3");
    expect(feld<HTMLInputElement>("Adresse für die Meldung").value).toMatch(/\/api\/v1\/meldung$/);
    knopf(dialog(), "Fertig")?.click();
    await warten();
    expect(root.innerHTML).not.toContain("demo-token");
    expect(zeilen(root, "Server").at(-1)).toContain("Server 3Noch keine Meldung");
  });

  it("offer a member nothing to change", async () => {
    const demo = demoZentrale();
    zentraleEinsetzen({
      ...demo,
      ich: async () => {
        const a = await demo.ich();
        return a.ok ? { ...a, daten: { ...a.daten, rolle: "mitglied" as const } } : a;
      },
    });
    const { root } = await oeffne("/einstellungen");
    expect(zeilen(root, "Server")).toHaveLength(2);
    for (const name of ["Server hinzufügen", "Neues Token", "Entfernen"])
      expect(knopf(root, name), name).toBeUndefined();
    aufraeumen();
    expect(knopf((await oeffne("/")).root, "Dienst beobachten")).toBeUndefined();
  });
});
