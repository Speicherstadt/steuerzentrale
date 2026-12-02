import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { backupQuelleEinsetzen } from "../daten/backups.ts";
import { benachrichtigungsQuelleEinsetzen } from "../daten/benachrichtigungen.ts";
import { dnsQuelleEinsetzen } from "../daten/dns.ts";
import { einstellungenQuelleEinsetzen } from "../daten/einstellungen.ts";
import { demoBackups } from "../demo/backups.ts";
import { demoBenachrichtigungen } from "../demo/benachrichtigungen.ts";
import { demoDns } from "../demo/dns.ts";
import { demoEinstellungenQuelle } from "../demo/einstellungen.ts";
import { demo } from "../demo/index.ts";
import {
  absenden,
  alarm,
  GESPEICHERT,
  karte,
  quellenEinsetzen,
  status,
  UNGESPEICHERT,
} from "./speicherstand-hilfen.tsx";
import { aufraeumen, eintragen, feld, knopf, oeffne, warten } from "./test-dom.tsx";

// Issue #96: the save state of the forms "Backup" and "Benachrichtigungen" (the form "DNS" and
// the common cases are in einstellungen-speicherstand.test.tsx)
beforeEach(quellenEinsetzen);
afterEach(aufraeumen);

describe("the S3 target form", () => {
  const backup = async () => {
    const { root } = await oeffne("/einstellungen?tab=backup");
    return { root, k: karte(root, "Backup") };
  };

  it("goes from unsaved to saved; the access fields are empty again after", async () => {
    const { root, k } = await backup();
    const region = status(k);
    eintragen("Bucket", "neuer-bucket", k);
    eintragen("Access Key des Admins", "admin", k);
    eintragen("Secret Key des Admins", "minio-geheim-123", k);
    flush();
    expect(status(k)?.textContent).toContain(UNGESPEICHERT);
    await absenden(k);
    const neu = karte(root, "Backup");
    expect(status(neu)).toBe(region); // announced as one region, not built anew
    expect(status(neu)?.textContent).toContain(GESPEICHERT);
    expect(feld<HTMLInputElement>("Bucket", neu).value).toBe("neuer-bucket");
    expect(feld<HTMLInputElement>("Secret Key des Admins", neu).value).toBe("");
  });

  it("keeps the input on a refusal and goes back to the saved state with Verwerfen", async () => {
    const quelle = demoBackups(demo);
    backupQuelleEinsetzen({
      ...quelle,
      zielSetzen: async () => ({ ok: false, status: 409, fehler: "ziel_in_benutzung" }),
    });
    const { k } = await backup();
    const vorher = feld<HTMLInputElement>("Bucket", k).value;
    eintragen("Bucket", "neuer-bucket", k);
    await absenden(k);
    expect(alarm(k)?.textContent).toContain("Speichern fehlgeschlagen:");
    expect(alarm(k)?.textContent).toContain("Endpunkt und Bucket bleiben");
    expect(feld<HTMLInputElement>("Bucket", k).value).toBe("neuer-bucket");
    knopf(k, "Verwerfen")?.click();
    flush();
    expect(feld<HTMLInputElement>("Bucket", k).value).toBe(vorher);
  });

  it("refuses one half of the access, naming both, and sends nothing", async () => {
    let gesendet = 0;
    const quelle = demoBackups(demo);
    backupQuelleEinsetzen({
      ...quelle,
      zielSetzen: (neu) => {
        gesendet++;
        return quelle.zielSetzen(neu);
      },
    });
    const { k } = await backup();
    eintragen("Access Key des Admins", "admin", k);
    await absenden(k);
    expect(alarm(k)?.textContent).toContain("gehören zusammen");
    expect(gesendet).toBe(0);
    expect(feld<HTMLInputElement>("Access Key des Admins", k).value).toBe("admin");
  });
});

describe("the mail server form", () => {
  const melden = async () => {
    const { root } = await oeffne("/einstellungen?tab=melden");
    return { root, k: karte(root, "Benachrichtigungen") };
  };

  it("goes from unsaved to saved and empties the password", async () => {
    const { root, k } = await melden();
    const region = status(k);
    eintragen("SMTP-Server", "mail.example.de", k);
    eintragen("Passwort", "neues-passwort-4711", k);
    flush();
    expect(status(k)?.textContent).toContain(UNGESPEICHERT);
    await absenden(k);
    const neu = karte(root, "Benachrichtigungen");
    expect(status(neu)).toBe(region);
    expect(status(neu)?.textContent).toContain(GESPEICHERT);
    expect(feld<HTMLInputElement>("SMTP-Server", neu).value).toBe("mail.example.de");
    expect(feld<HTMLInputElement>("Passwort", neu).value).toBe("");
  });

  it("keeps the input on a failure, and Verwerfen restores the saved server", async () => {
    const quelle = demoBenachrichtigungen();
    benachrichtigungsQuelleEinsetzen({
      ...quelle,
      setzen: async () => ({ ok: false, status: 0, fehler: "netz" }),
    });
    const { k } = await melden();
    const vorher = feld<HTMLInputElement>("SMTP-Server", k).value;
    eintragen("SMTP-Server", "mail.example.de", k);
    await absenden(k);
    expect(alarm(k)?.textContent).toContain("Die Zentrale antwortet nicht.");
    expect(feld<HTMLInputElement>("SMTP-Server", k).value).toBe("mail.example.de");
    knopf(k, "Verwerfen")?.click();
    flush();
    expect(feld<HTMLInputElement>("SMTP-Server", k).value).toBe(vorher);
    expect(alarm(k)).toBeNull();
  });
});

/**
 * A source whose read waits (`freigeben`) once its write was called; with `scheitern` the read
 * is refused instead of waiting
 */
const haengend = <Q extends object>(
  quelle: Q,
  setzen: keyof Q,
  lesen: keyof Q,
  scheitern?: "verweigert",
) => {
  type Aufruf = (...a: unknown[]) => Promise<unknown>;
  const f = quelle as unknown as Record<keyof Q, Aufruf>;
  let gesetzt = false;
  let frei: () => void = () => {};
  const neu = {
    ...quelle,
    [setzen]: async (...a: unknown[]) => {
      gesetzt = true;
      return f[setzen](...a);
    },
    [lesen]: async (...a: unknown[]) => {
      if (gesetzt && scheitern === "verweigert") return { ok: false, status: 0, fehler: "netz" };
      if (gesetzt) await new Promise<void>((weiter) => (frei = weiter));
      return f[lesen](...a);
    },
  } as Q;
  return { quelle: neu, freigeben: () => frei() };
};

describe("the reload after a save, in every form", () => {
  const FAELLE = [
    {
      name: "DNS",
      pfad: "/einstellungen?tab=dns",
      karte: "DNS",
      feld: "Domain",
      wert: "neu.example.de",
      einsetzen: (scheitern?: "verweigert") => {
        const h = haengend(demoDns(), "setzen", "lesen", scheitern);
        dnsQuelleEinsetzen(h.quelle);
        return h.freigeben;
      },
    },
    {
      name: "Backup",
      pfad: "/einstellungen?tab=backup",
      karte: "Backup",
      feld: "Bucket",
      wert: "neuer-bucket",
      einsetzen: (scheitern?: "verweigert") => {
        const h = haengend(demoBackups(demo), "zielSetzen", "ziel", scheitern);
        backupQuelleEinsetzen(h.quelle);
        return h.freigeben;
      },
    },
    {
      name: "Benachrichtigungen",
      pfad: "/einstellungen?tab=melden",
      karte: "Benachrichtigungen",
      feld: "SMTP-Server",
      wert: "mail.example.de",
      einsetzen: (scheitern?: "verweigert") => {
        const h = haengend(demoBenachrichtigungen(), "setzen", "lesen", scheitern);
        benachrichtigungsQuelleEinsetzen(h.quelle);
        return h.freigeben;
      },
    },
    {
      name: "Werte für Apps",
      pfad: "/einstellungen",
      karte: "Werte für Apps",
      feld: "Hersteller-ID für ELSTER",
      wert: "54321",
      einsetzen: (scheitern?: "verweigert") => {
        const h = haengend(demoEinstellungenQuelle(demo), "aendern", "apps", scheitern);
        einstellungenQuelleEinsetzen(h.quelle);
        return h.freigeben;
      },
    },
  ];

  it.each(FAELLE)("$name: inert and not saved until the reload landed", async (f) => {
    const freigeben = f.einsetzen();
    const { root } = await oeffne(f.pfad);
    const k = karte(root, f.karte);
    eintragen(f.feld, f.wert, k);
    await absenden(k);
    expect(feld(f.feld, k).closest("[inert]")).not.toBeNull();
    expect(status(k)?.textContent).not.toContain(GESPEICHERT);
    freigeben();
    await warten();
    expect(feld(f.feld, karte(root, f.karte)).closest("[inert]")).toBeNull();
    expect(status(karte(root, f.karte))?.textContent).toContain(GESPEICHERT);
  });

  // The reads never reject (`api()` turns a failure into an answer), so only a refused reload
  // occurs: the page then shows its usual read error in place of the form, not a failed save
  it.each(FAELLE)(
    "$name: a refused reload is the page's read error, not a failed save",
    async (f) => {
      f.einsetzen("verweigert");
      const { root } = await oeffne(f.pfad);
      eintragen(f.feld, f.wert, karte(root, f.karte));
      await absenden(karte(root, f.karte));
      expect(root.textContent).not.toContain("Speichern fehlgeschlagen");
      expect(root.querySelector('[role="alert"]')?.textContent).toBe(
        "Die Zentrale antwortet nicht.",
      );
    },
  );
});
