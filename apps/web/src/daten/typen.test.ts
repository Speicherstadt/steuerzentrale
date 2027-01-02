import { describe, expectTypeOf, it } from "vitest";
import type {
  EntfernenEingabe,
  TestAntwort,
} from "../../../zentrale/src/routes/benachrichtigungen.ts";
import type { OhneAngaben } from "../../../zentrale/src/routes/deps.ts";
import type { DienstAntwort, QuelleEingabe } from "../../../zentrale/src/routes/dienste.ts";
import type {
  AnnehmenEingabe,
  AnsehenEingabe,
  EinladungAnsicht,
} from "../../../zentrale/src/routes/einladungen.ts";
import type {
  ErsterInhaberAntwort,
  ErsterInhaberEingabe,
} from "../../../zentrale/src/routes/erster-inhaber.ts";
import type { Einrichtung } from "../anmeldung/sitzung.ts";
import type {
  Benachrichtigungen,
  EinstellungenEingabe,
  NeuerEmpfaenger,
} from "./benachrichtigungen.ts";
import type {
  AuditEintrag,
  DienstAngaben,
  Ereignis,
  Ich,
  Mitglied,
  NeuesToken,
  Seite,
  Uebersicht,
  Verfuegbarkeit,
} from "./zentrale.ts";

/*
 * The web takes the Zentrale's types over the declarations `tsc -b` writes to node_modules/.tsbuild.
 * A module missing from there would turn a type into `any` without an error, and a change in the
 * Zentrale would no longer reach the web. So no type of an answer or a request holds an `any`. Only
 * `tsc` checks this; under vitest these tests always pass.
 */

type IstAny<T> = 0 extends 1 & T ? true : false;

/** The paths at which `T` is `any`, five levels deep; `never` without one */
type AnyIn<T, Pfad extends string = "", Tiefe extends 0[] = []> =
  IstAny<T> extends true
    ? `${Pfad}: any`
    : Tiefe["length"] extends 5
      ? never
      : T extends readonly (infer E)[]
        ? AnyIn<E, `${Pfad}[]`, [...Tiefe, 0]>
        : T extends object
          ? { [K in keyof T & string]-?: AnyIn<T[K], `${Pfad}.${K}`, [...Tiefe, 0]> }[keyof T &
              string]
          : never;

describe("the types taken from the Zentrale", () => {
  it("hold no any in an answer", () => {
    expectTypeOf<AnyIn<Uebersicht>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<Verfuegbarkeit>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<Seite<Ereignis>>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<Seite<AuditEintrag>>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<Mitglied>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<Ich>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<DienstAntwort>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<NeuesToken>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<Benachrichtigungen>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<TestAntwort>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<Einrichtung>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<EinladungAnsicht>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<ErsterInhaberAntwort>>().toEqualTypeOf<never>();
  });

  it("hold no any in a request", () => {
    expectTypeOf<AnyIn<DienstAngaben>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<EinstellungenEingabe>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<EntfernenEingabe>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<OhneAngaben>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<NeuerEmpfaenger>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<QuelleEingabe>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<AnsehenEingabe>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<AnnehmenEingabe>>().toEqualTypeOf<never>();
    expectTypeOf<AnyIn<ErsterInhaberEingabe>>().toEqualTypeOf<never>();
  });

  it("find an any where there is one", () => {
    // biome-ignore lint/suspicious/noExplicitAny: the case the types above must not have
    expectTypeOf<AnyIn<{ a: { b: any }[] }>>().toEqualTypeOf<".a[].b: any">();
  });
});
