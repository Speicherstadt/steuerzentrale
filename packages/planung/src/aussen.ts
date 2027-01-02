/*
 * The check from outside (docs/aussen.md): the Zentrale resolves a service's public host, connects
 * with TLS and asks for its health path. The steps go in order and the first that fails is the
 * reason; what the steps answered comes in as data, so this stays pure. A check is green or red;
 * without a check for three minutes the state is unknown.
 */

/** A foreign error text is shown, not kept whole: this many characters at most */
export const GRUND_MAX = 500;

export type AussenZustand = "gruen" | "rot" | "unbekannt";

/**
 * Why: `erreichbar` (green, with status and time), `dns` (the name does not resolve),
 * `zertifikat` (TLS refused the certificate), `verbindung` (no connection or no answer), `health`
 * (a status that is not fine), `keine_pruefung` (none for three minutes)
 */
export type AussenGrundCode =
  | "erreichbar"
  | "dns"
  | "zertifikat"
  | "verbindung"
  | "health"
  | "keine_pruefung";

export type AussenGrund = { code: AussenGrundCode; werte: Record<string, string> };

export type AussenErgebnis = { zustand: "gruen" | "rot"; grund: AussenGrund };

export type DnsAntwort = { ok: true; a: string[]; aaaa: string[] } | { ok: false; fehler: string };

export type TlsAntwort =
  | { ok: true; gueltigBis: number }
  | { ok: false; art: "zertifikat" | "netz"; fehler: string };

export type HttpAntwort = { ok: true; status: number; ms: number } | { ok: false; fehler: string };

/** What each step answered; a step after one that failed is not taken */
export type Probe = { dns: DnsAntwort; tls?: TlsAntwort; http?: HttpAntwort };

/** Without a check for this long the state from outside is unknown (three checks missed) */
export const AUSSEN_FRIST_MS = 3 * 60_000;

const rot = (code: AussenGrundCode, werte: Record<string, string>): AussenErgebnis => ({
  zustand: "rot",
  grund: { code, werte },
});

const kurz = (text: string) => text.slice(0, GRUND_MAX);

/** Rates one check from outside: 200–399 on the health path is healthy */
export const aussenBewerten = (p: Probe): AussenErgebnis => {
  if (!p.dns.ok) return rot("dns", { fehler: kurz(p.dns.fehler) });
  if (!p.tls) return rot("verbindung", { fehler: "keine TLS-Prüfung" });
  if (!p.tls.ok)
    return rot(p.tls.art === "zertifikat" ? "zertifikat" : "verbindung", {
      fehler: kurz(p.tls.fehler),
    });
  if (!p.http) return rot("verbindung", { fehler: "keine Anfrage" });
  if (!p.http.ok) return rot("verbindung", { fehler: kurz(p.http.fehler) });
  if (p.http.status < 200 || p.http.status >= 400)
    return rot("health", { status: String(p.http.status) });
  return {
    zustand: "gruen",
    grund: { code: "erreichbar", werte: { status: String(p.http.status), ms: String(p.http.ms) } },
  };
};

/** The state from outside: since when it holds and when the last check came */
export type AussenStand = {
  zustand: AussenZustand;
  grund: AussenGrund;
  seit: number;
  geprueftAm: number;
};

/** The state after a check: `seit` stays while the state does, a change starts it anew */
export const aussenFortschreiben = (
  alt: AussenStand | null,
  neu: AussenErgebnis,
  jetzt: number,
): AussenStand => ({
  ...neu,
  seit: alt === null || alt.zustand !== neu.zustand ? jetzt : alt.seit,
  geprueftAm: jetzt,
});

/** The state as it stands at `jetzt`: unknown once no check came for three minutes */
export const aussenJetzt = (stand: AussenStand, jetzt: number): AussenStand => {
  const faellig = stand.geprueftAm + AUSSEN_FRIST_MS;
  if (stand.zustand === "unbekannt" || jetzt < faellig) return stand;
  return {
    zustand: "unbekannt",
    grund: { code: "keine_pruefung", werte: {} },
    seit: faellig,
    geprueftAm: stand.geprueftAm,
  };
};
