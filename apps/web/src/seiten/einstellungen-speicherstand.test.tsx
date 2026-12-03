import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Fehlschlag } from "../anmeldung/api.ts";
import { dnsQuelleEinsetzen } from "../daten/dns.ts";
import { demoDns } from "../demo/dns.ts";
import {
  absenden,
  alarm,
  GESPEICHERT,
  karte,
  quellenEinsetzen,
  rolle,
  status,
  UNGESPEICHERT,
} from "./speicherstand-hilfen.tsx";
import { aufraeumen, dialog, eintragen, feld, knopf, oeffne, warten } from "./test-dom.tsx";

// Issue #96: the save state and the save bar of the settings' forms, and the question before
// leaving with unsaved changes (DESIGN.md, "Speicherstand"), against the demo sources
beforeEach(quellenEinsetzen);
afterEach(() => {
  vi.useRealTimers();
  aufraeumen();
});

const DOMAIN = "apps.beispiel-hosting.de";

const dns = async () => {
  const { root, router } = await oeffne("/einstellungen?tab=dns");
  return { root, router, k: karte(root, "DNS") };
};
/** The demo source with its save held back or refused by `davor` (a reason, or nothing to go on) */
const dnsMit = (davor: () => Promise<Fehlschlag | undefined>) => {
  const quelle = demoDns();
  dnsQuelleEinsetzen({
    ...quelle,
    setzen: async (neu) => (await davor()) ?? quelle.setzen(neu),
  });
};
const hierhin = async (router: Awaited<ReturnType<typeof oeffne>>["router"], tab: string) => {
  void router.navigate({ to: "/einstellungen", search: { tab: tab as "backup" } });
  await warten();
};

describe("the save state of a form", () => {
  it("is saved and not to discard while nothing changed; leaving asks nothing", async () => {
    const { k, router } = await dns();
    expect(status(k)?.textContent).toContain(GESPEICHERT);
    expect(knopf(k, "Verwerfen")?.disabled).toBe(true);
    expect(knopf(k, "Speichern")?.disabled).toBe(false);
    await hierhin(router, "backup");
    expect(router.state.location.search).toEqual({ tab: "backup" });
    expect(document.querySelector("dialog[open]")).toBeNull();
  });

  it("is unsaved after a change and saved again when changed back", async () => {
    const { k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    flush();
    expect(status(k)?.textContent).toContain(UNGESPEICHERT);
    expect(knopf(k, "Verwerfen")?.disabled).toBe(false);
    eintragen("Domain", DOMAIN, k);
    flush();
    expect(status(k)?.textContent).toContain(GESPEICHERT);
  });

  it("is brought back to the saved state by Verwerfen, not emptied", async () => {
    const { k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    eintragen("API-Token", "geheim-123", k);
    flush();
    knopf(k, "Verwerfen")?.click();
    flush();
    expect(feld<HTMLInputElement>("Domain", k).value).toBe(DOMAIN);
    expect(feld<HTMLInputElement>("API-Token", k).value).toBe("");
    expect(status(k)?.textContent).toContain(GESPEICHERT);
  });

  it("keeps the status region through a save and shows no old status line", async () => {
    const { root, k } = await dns();
    const region = status(k);
    eintragen("Domain", "neu.example.de", k);
    await absenden(k);
    expect(status(karte(root, "DNS"))).toBe(region);
    expect(region?.textContent).toContain(GESPEICHERT);
    expect(root.textContent).not.toContain("DNS-Einstellungen gespeichert.");
  });
});

describe("saving", () => {
  it("shows 'Speichert …' only after 400 ms and disables the button at once", async () => {
    let fertig: () => void = () => {};
    let aufrufe = 0;
    dnsMit(() => {
      aufrufe++;
      return new Promise((f) => (fertig = () => f(undefined)));
    });
    const { k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    k.querySelector("form")?.requestSubmit();
    flush();
    // not `disabled` (it would take the focus away), but inert fields and a second submit ignored
    expect(knopf(k, "Speichern")?.getAttribute("aria-disabled")).toBe("true");
    expect(feld("Domain", k).closest("[inert]")).not.toBeNull();
    k.querySelector("form")?.requestSubmit();
    flush();
    expect(aufrufe).toBe(1);
    vi.advanceTimersByTime(399);
    flush();
    expect(status(k)?.textContent).toContain(UNGESPEICHERT);
    vi.advanceTimersByTime(1);
    flush();
    expect(status(k)?.textContent).toContain("Speichert");
    fertig();
    vi.useRealTimers();
    await warten();
    expect(status(k)?.textContent).toContain(GESPEICHERT);
    expect(feld<HTMLInputElement>("Domain", k).value).toBe("neu.example.de");
    expect(feld("Domain", k).closest("[inert]")).toBeNull();
    expect(knopf(k, "Speichern")?.hasAttribute("aria-disabled")).toBe(false);
  });

  it("shows a thrown error as a failed save and lets save again", async () => {
    let aufrufe = 0;
    dnsMit(async () => {
      if (++aufrufe === 1) throw new Error("boom");
      return undefined;
    });
    const { k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    await absenden(k);
    expect(alarm(k)?.textContent).toContain("Das hat nicht geklappt.");
    expect(feld("Domain", k).closest("[inert]")).toBeNull();
    expect(knopf(k, "Speichern")?.hasAttribute("aria-disabled")).toBe(false);
    await absenden(k);
    expect(status(k)?.textContent).toContain(GESPEICHERT);
  });
});

describe("saving, focus and failure", () => {
  it("gives the focus back only when it is nowhere, and leaves one set elsewhere", async () => {
    let fertig: () => void = () => {};
    dnsMit(() => new Promise((f) => (fertig = () => f(undefined))));
    const { k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    feld<HTMLInputElement>("Domain", k).focus();
    k.querySelector("form")?.requestSubmit();
    flush();
    feld<HTMLInputElement>("Domain", k).blur(); // what an inert field does to its focus
    fertig();
    await warten();
    expect(document.activeElement).toBe(feld("Domain", k));
    eintragen("Domain", "noch.example.de", k);
    feld<HTMLInputElement>("Domain", k).focus();
    k.querySelector("form")?.requestSubmit();
    flush();
    knopf(k, "Speichern")?.focus(); // outside the inert fields
    fertig();
    await warten();
    expect(document.activeElement).toBe(knopf(k, "Speichern"));
  });

  it("never shows 'Speichert …' for a quick answer", async () => {
    const { k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    const gesehen: string[] = [];
    new MutationObserver(() => gesehen.push(status(k)?.textContent ?? "")).observe(k, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    await absenden(k);
    expect(gesehen.some((t) => t.includes("Speichert"))).toBe(false);
  });

  it("keeps the input on a failure, says why, and tries again", async () => {
    let aufrufe = 0;
    dnsMit(async () => (++aufrufe === 1 ? { ok: false, status: 0, fehler: "netz" } : undefined));
    const { k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    await absenden(k);
    expect(alarm(k)?.textContent).toContain("Speichern fehlgeschlagen:");
    expect(alarm(k)?.textContent).toContain("Die Zentrale antwortet nicht.");
    expect(alarm(k)?.textContent).toContain("Deine Eingaben sind noch da.");
    expect(feld<HTMLInputElement>("Domain", k).value).toBe("neu.example.de");
    expect(knopf(k, "Verwerfen")?.disabled).toBe(false);
    expect(alarm(k)).not.toBeNull(); // nothing takes the error away by itself
    knopf(k, "Erneut versuchen")?.click();
    await warten();
    expect(aufrufe).toBe(2);
    expect(alarm(k)).toBeNull();
    expect(status(k)?.textContent).toContain(GESPEICHERT);
  });

  it("takes the error away with Verwerfen, back to the saved state", async () => {
    dnsMit(async () => ({ ok: false, status: 0, fehler: "netz" }));
    const { k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    await absenden(k);
    expect(alarm(k)).not.toBeNull();
    knopf(k, "Verwerfen")?.click();
    flush();
    expect(alarm(k)).toBeNull();
    expect(feld<HTMLInputElement>("Domain", k).value).toBe(DOMAIN);
    expect(status(k)?.textContent).toContain(GESPEICHERT);
  });
});

const abschnittLink = (root: HTMLElement, text: string) =>
  [
    ...root.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Abschnitte der Einstellungen"] a'),
  ].find((a) => a.textContent?.includes(text));

describe("leaving with unsaved changes", () => {
  it("asks, and 'Weiter bearbeiten' (also Escape) stays with the input", async () => {
    const { root, router, k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    flush();
    abschnittLink(root, "Backup-Ziel")?.click();
    await warten();
    const d = dialog();
    expect(d.textContent).toContain("Änderungen verwerfen?");
    expect(d.textContent).toContain("Deine Änderungen an „DNS“ sind noch nicht gespeichert.");
    expect(knopf(d, "Weiter bearbeiten")?.hasAttribute("autofocus")).toBe(true);
    knopf(d, "Weiter bearbeiten")?.click();
    await warten();
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(router.state.location.search).toEqual({ tab: "dns" });
    expect(feld<HTMLInputElement>("Domain", k).value).toBe("neu.example.de");
    await hierhin(router, "backup");
    dialog().close(); // what Escape does
    await warten();
    expect(router.state.location.search).toEqual({ tab: "dns" });
    expect(feld<HTMLInputElement>("Domain", k).value).toBe("neu.example.de");
  });

  it("goes on with 'Verwerfen', and the saved state is shown when coming back", async () => {
    const { root, router, k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    flush();
    abschnittLink(root, "Backup-Ziel")?.click();
    await warten();
    knopf(dialog(), "Verwerfen")?.click();
    await warten();
    expect(router.state.location.search).toEqual({ tab: "backup" });
    await hierhin(router, "dns");
    expect(feld<HTMLInputElement>("Domain", karte(root, "DNS")).value).toBe(DOMAIN);
  });

  it("does not ask for the section that is already shown", async () => {
    const { root, k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    flush();
    abschnittLink(root, "Adressen und DNS")?.click();
    await warten();
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(feld<HTMLInputElement>("Domain", k).value).toBe("neu.example.de");
  });

  it("does not ask a member, who has no form", async () => {
    rolle("mitglied");
    const { root, router, k } = await dns();
    expect(k.querySelector("form")).toBeNull();
    expect(status(k)).toBeNull();
    abschnittLink(root, "Backup-Ziel")?.click();
    await warten();
    expect(router.state.location.search).toEqual({ tab: "backup" });
  });
});

describe("signing out", () => {
  it("signing out with unsaved changes goes to /anmelden without asking", async () => {
    const { root, router, k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    flush();
    root.querySelector<HTMLElement>('button[aria-label="Abmelden"]')?.click();
    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/anmelden"));
    expect(document.querySelector("dialog[open]")).toBeNull();
  });

  it("signing out while it saves goes to /anmelden without asking", async () => {
    dnsMit(() => new Promise(() => {}));
    const { root, router, k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    k.querySelector("form")?.requestSubmit();
    flush();
    root.querySelector<HTMLElement>('button[aria-label="Abmelden"]')?.click();
    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/anmelden"));
    expect(document.querySelector("dialog[open]")).toBeNull();
  });
});

describe("the reload after a save", () => {
  it("keeps the fields inert and the state unsaved until the reload landed", async () => {
    let freigeben: () => void = () => {};
    let gespeichert = false;
    const quelle = demoDns();
    dnsQuelleEinsetzen({
      ...quelle,
      setzen: async (neu) => {
        gespeichert = true;
        return quelle.setzen(neu);
      },
      lesen: async () => {
        if (gespeichert) await new Promise<void>((f) => (freigeben = f));
        return quelle.lesen();
      },
    });
    const { k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    await absenden(k);
    expect(feld("Domain", k).closest("[inert]")).not.toBeNull();
    expect(status(k)?.textContent).not.toContain(GESPEICHERT);
    freigeben();
    await warten();
    expect(feld("Domain", k).closest("[inert]")).toBeNull();
    expect(status(k)?.textContent).toContain(GESPEICHERT);
    expect(feld<HTMLInputElement>("Domain", k).value).toBe("neu.example.de");
  });
});

describe("leaving while it saves", () => {
  it("does not ask 'Verwerfen' for a section change, but stays until the save is done", async () => {
    let fertig: () => void = () => {};
    dnsMit(() => new Promise((f) => (fertig = () => f({ ok: false, status: 0, fehler: "netz" }))));
    const { root, router, k } = await dns();
    eintragen("Domain", "neu.example.de", k);
    k.querySelector("form")?.requestSubmit();
    flush();
    abschnittLink(root, "Backup-Ziel")?.click();
    await warten();
    // refused: a "Verwerfen" now would leave while the request runs, and its failure would go unseen
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(router.state.location.search).toEqual({ tab: "dns" });
    fertig();
    await warten();
    expect(document.querySelector("dialog[open]")).toBeNull();
    expect(router.state.location.search).toEqual({ tab: "dns" });
    expect(alarm(k)?.textContent).toContain("Speichern fehlgeschlagen:");
    expect(feld<HTMLInputElement>("Domain", k).value).toBe("neu.example.de");
  });
});

describe("the mail server and the recipients", () => {
  it("keeps unsaved mail server input when a recipient is added", async () => {
    const { root } = await oeffne("/einstellungen?tab=melden");
    const k = karte(root, "Benachrichtigungen");
    eintragen("SMTP-Server", "mail.example.de", k);
    flush();
    knopf(root, "Empfänger hinzufügen")?.click();
    await warten();
    eintragen("Empfänger", "neu@beispiel.de");
    flush();
    dialog().querySelector("form")?.requestSubmit();
    await warten();
    expect(root.textContent).toContain("Empfänger hinzugefügt.");
    expect(status(k)?.textContent).toContain(UNGESPEICHERT);
    expect(feld<HTMLInputElement>("SMTP-Server", k).value).toBe("mail.example.de");
  });
});
