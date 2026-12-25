import { setLocale } from "@steuerzentrale/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  apiBenachrichtigungen,
  benachrichtigungsQuelleEinsetzen,
} from "../daten/benachrichtigungen.ts";
import { apiZentrale, zentraleEinsetzen } from "../daten/zentrale.ts";
import { aufraeumen, demoEinsetzen, oeffne, warten } from "../seiten/test-dom.tsx";
import { api } from "./api.ts";
import { sitzungVerwerfen } from "./gemerkt.ts";
import { abmelden, sitzungsZustand, waechterEinsetzen } from "./sitzung.ts";

/*
 * The guard of the shell in the router, as main.tsx puts it in, against a stand-in for the Zentrale:
 * how often a change of page asks GET /api/v1/einrichtung, and that nothing it answered outlives the
 * session it was asked in. The pages themselves show the demo fixtures.
 */

const FRAGE = "/api/v1/einrichtung";
const BEREIT = { passwort: true, totp: true, passkeys: 0, zweiterFaktor: true };
const OHNE_FAKTOR = { ...BEREIT, totp: false, zweiterFaktor: false };

type Lage = { status: number; koerper: unknown };
const bereit: Lage = { status: 200, koerper: BEREIT };
const ohneFaktor: Lage = { status: 200, koerper: OHNE_FAKTOR };
const abgemeldet: Lage = { status: 401, koerper: { fehler: "nicht_angemeldet" } };
const kaputt: Lage = { status: 500, koerper: { fehler: "intern" } };

let lage: Lage;
let andere: Lage;
let fragen: number;

const antworten = ({ status, koerper }: Lage) => Response.json(koerper, { status });

beforeEach(() => {
  setLocale("de", { reload: false });
  demoEinsetzen();
  lage = bereit;
  andere = { status: 200, koerper: {} };
  fragen = 0;
  sitzungVerwerfen();
  vi.stubGlobal("fetch", async (pfad: string) => {
    if (pfad === "/api/auth/sign-out") lage = abgemeldet;
    if (pfad !== FRAGE) return antworten(andere);
    fragen++;
    return antworten(lage);
  });
  waechterEinsetzen(sitzungsZustand);
});

afterEach(() => {
  aufraeumen();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Router = Awaited<ReturnType<typeof oeffne>>["router"];
const gehe = async (router: Router, to: "/" | "/protokoll" | "/einstellungen") => {
  await router.navigate({ to });
  await warten();
  return router.state.location.pathname;
};

describe("the guard at a change of page", () => {
  it("asks the Zentrale once for several changes of page", async () => {
    const { router } = await oeffne("/");
    expect(await gehe(router, "/protokoll")).toBe("/protokoll");
    expect(await gehe(router, "/einstellungen")).toBe("/einstellungen");
    expect(await gehe(router, "/")).toBe("/");
    expect(fragen).toBe(1);
  });

  it("leads to the sign-in at the next change after signing out", async () => {
    const { router } = await oeffne("/");
    await gehe(router, "/protokoll");
    await abmelden();
    expect(await gehe(router, "/einstellungen")).toBe("/anmelden");
  });

  it("asks again after a while, so a session that ended unused leads to the sign-in", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { router } = await oeffne("/");
    lage = abgemeldet;
    vi.setSystemTime(Date.now() + 6 * 60_000);
    expect(await gehe(router, "/protokoll")).toBe("/anmelden");
  });

  it.each([
    ["/protokoll", {}],
    ["/einstellungen", { tab: "melden" }],
  ] as const)(
    "says at %s that the session ended elsewhere, then leads to the sign-in",
    async (to, search) => {
      zentraleEinsetzen(apiZentrale);
      benachrichtigungsQuelleEinsetzen(apiBenachrichtigungen);
      const { root, router } = await oeffne("/");
      lage = abgemeldet;
      andere = abgemeldet;
      await router.navigate({ to, search });
      await vi.waitFor(() =>
        expect(root.querySelector("main")?.textContent).toContain("Du bist nicht mehr angemeldet."),
      );
      expect(await gehe(router, "/")).toBe("/anmelden");
    },
  );

  it("is not kept from a slow answer after a newer one said signed out", async () => {
    const { router } = await oeffne("/anmelden");
    const offen: (() => void)[] = [];
    vi.stubGlobal("fetch", async (pfad: string) => {
      if (pfad !== FRAGE) return antworten(andere);
      const antwort = antworten(lage);
      if (lage === bereit) await new Promise<void>((fertig) => offen.push(fertig));
      return antwort;
    });
    router.navigate({ to: "/protokoll" });
    await vi.waitFor(() => expect(offen).toHaveLength(1));
    lage = abgemeldet; // ended in another tab
    expect(await gehe(router, "/einstellungen")).toBe("/anmelden");
    offen[0]?.();
    await warten();
    expect(await gehe(router, "/")).toBe("/anmelden");
  });
});

/** Fills in every field of the page's form and sends it */
const absenden = async (root: HTMLElement) => {
  for (const feld of root.querySelectorAll<HTMLInputElement>("main form input")) feld.value = "x";
  root
    .querySelector("main form")
    ?.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
  await warten();
};

describe("another account in the same tab", () => {
  // The account before was ready; the new one has no second factor yet, so only the setup is open
  it.each([
    ["/anmelden", {}],
    ["/einladung", { betreiber: "Teufel IT", rolle: "mitglied", gueltigBis: 0 }],
    ["/erster-inhaber", { offen: true }],
  ] as const)("is asked about after %s, not taken as ready", async (seite, koerper) => {
    const { root, router } = await oeffne("/protokoll");
    andere = { status: 200, koerper };
    await router.navigate({ to: seite });
    await warten();
    lage = ohneFaktor;
    await absenden(root);
    expect(await gehe(router, "/einstellungen")).toBe("/einrichtung");
    lage = bereit;
    expect(await gehe(router, "/einstellungen")).toBe("/einstellungen");
  });

  it("is asked about after a question of the account before was still on its way", async () => {
    const { root, router } = await oeffne("/anmelden");
    // The change to /protokoll waits for its answer while the sign-in opens again
    const offen: (() => void)[] = [];
    vi.stubGlobal("fetch", async (pfad: string) => {
      if (pfad !== FRAGE) return antworten(andere);
      const antwort = antworten(lage);
      if (lage === bereit) await new Promise<void>((fertig) => offen.push(fertig));
      return antwort;
    });
    router.navigate({ to: "/protokoll" });
    await vi.waitFor(() => expect(offen).toHaveLength(1));
    await router.navigate({ to: "/anmelden" });
    await warten();
    // its answer comes, and that to a question asked again for want of a valid one
    while (offen.length) {
      offen.shift()?.();
      await warten();
    }
    lage = ohneFaktor;
    await absenden(root);
    expect(router.state.location.pathname).toBe("/einrichtung");
  });

  // Signed in before, back at the sign-in: the answer to it comes only after one went back again
  const anmeldenUndZurueck = async (koerper: object, danach: Lage) => {
    const { root, router } = await oeffne("/protokoll");
    await router.navigate({ to: "/anmelden" });
    await warten();
    let ankommen = () => {};
    vi.stubGlobal("fetch", async (pfad: string) => {
      if (pfad === FRAGE) return antworten(lage);
      await new Promise<void>((fertig) => {
        ankommen = fertig;
      });
      lage = danach;
      return antworten({ status: 200, koerper });
    });
    await absenden(root);
    router.history.back();
    await warten();
    expect(router.state.location.pathname).toBe("/protokoll");
    ankommen();
    await warten();
    return router;
  };

  it("is asked about if one went back while its sign-in was on its way", async () => {
    const router = await anmeldenUndZurueck({}, ohneFaktor);
    expect(router.state.location.pathname).toBe("/einrichtung");
  });

  it("is asked about if one went back and its sign-in still wants the code", async () => {
    const router = await anmeldenUndZurueck({ twoFactorRedirect: true }, abgemeldet);
    expect(await gehe(router, "/einstellungen")).toBe("/anmelden");
  });
});

describe("the state of the session", () => {
  it("is asked again after a 401 from any request", async () => {
    expect(await sitzungsZustand()).toBe("bereit");
    andere = abgemeldet;
    lage = abgemeldet;
    await api("/api/v1/uebersicht");
    expect(await sitzungsZustand()).toBe("abgemeldet");
  });

  it("is asked again after a request refused for want of the second factor", async () => {
    expect(await sitzungsZustand()).toBe("bereit");
    andere = { status: 403, koerper: { fehler: "zweiter_faktor_fehlt" } };
    lage = ohneFaktor;
    await api("/api/v1/uebersicht");
    expect(await sitzungsZustand()).toBe("einrichtung");
  });

  it.each([
    ["the second factor", "/api/auth/two-factor/verify-totp", 200],
    ["a passkey", "/api/auth/passkey/verify-authentication", 200],
    ["a sign-in that failed", "/api/auth/sign-in/email", 500],
  ] as const)("is asked again after %s", async (_, pfad, status) => {
    expect(await sitzungsZustand()).toBe("bereit");
    andere = { status, koerper: {} };
    lage = ohneFaktor;
    await api(pfad, { body: {} });
    expect(await sitzungsZustand()).toBe("einrichtung");
  });

  it("stays after a request the role refuses", async () => {
    await sitzungsZustand();
    andere = { status: 403, koerper: { fehler: "keine_berechtigung" } };
    await api("/api/v1/uebersicht");
    await sitzungsZustand();
    expect(fragen).toBe(1);
  });

  it("is never kept as signed out, without its second factor or unknown", async () => {
    for (const [neu, zustand] of [
      [kaputt, "unbekannt"],
      [abgemeldet, "abgemeldet"],
      [ohneFaktor, "einrichtung"],
      [bereit, "bereit"],
    ] as const) {
      lage = neu;
      expect(await sitzungsZustand()).toBe(zustand);
    }
  });

  it("is unknown without a network and asked again at once", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    expect(await sitzungsZustand()).toBe("unbekannt");
    vi.stubGlobal("fetch", async () => antworten(bereit));
    expect(await sitzungsZustand()).toBe("bereit");
  });

  it("is not taken from an answer to the session before", async () => {
    const offen: ((antwort: Response) => void)[] = [];
    vi.stubGlobal("fetch", () => new Promise<Response>((fertig) => offen.push(fertig)));
    const zustand = sitzungsZustand();
    await vi.waitFor(() => expect(offen).toHaveLength(1));
    sitzungVerwerfen();
    offen[0]?.(antworten(bereit));
    await vi.waitFor(() => expect(offen).toHaveLength(2));
    offen[1]?.(antworten(ohneFaktor));
    expect(await zustand).toBe("einrichtung");
  });
});
