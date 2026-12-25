import { Input, m } from "@steuerzentrale/ui";
import { createMemo, createUniqueId, For } from "solid-js";
import type { Antwort } from "../anmeldung/api.ts";
import {
  type Benachrichtigungen,
  benachrichtigungsQuelle,
  type EinstellungenEingabe,
  type Sicherheit,
} from "../daten/benachrichtigungen.ts";
import { Angaben } from "../teile/karte.tsx";
import { createSpeicher } from "../teile/speicher.ts";
import { Speicherformular, VerwerfenDialog } from "../teile/speicherleiste.tsx";

/*
 * The mail server and the quiet hours of the settings' tab "Benachrichtigungen": the owner sets them, a member reads them. The password never comes
 * back: it shows only as set, and an empty field keeps it. An empty server means webhooks only;
 * both times empty mean no quiet hours.
 */

export const FEHLER: Record<string, () => string> = {
  ungueltig: m.melden_fehler_ungueltig,
  keine_berechtigung: m.fehler_keine_berechtigung,
  netz: m.fehler_netz,
};

export const fehlerText = (a: Antwort<unknown>) =>
  a.ok ? "" : (FEHLER[a.fehler] ?? m.fehler_unbekannt)();

const mono = (text: string) => <span class="font-mono text-xs">{text}</span>;

const SICHERHEIT: Record<Sicherheit, () => string> = {
  starttls: m.melden_sicherheit_starttls,
  tls: m.melden_sicherheit_tls,
  keine: m.melden_sicherheit_keine,
};

const ruhezeitText = (b: Benachrichtigungen) =>
  b.ruhezeit
    ? m.melden_ruhezeit_wert({ von: b.ruhezeit.von, bis: b.ruhezeit.bis })
    : m.melden_keine();

export const VersandLesen = (props: { b: Benachrichtigungen }) => (
  <Angaben
    zeilen={[
      {
        name: m.einst_smtp(),
        wert: props.b.smtp
          ? mono(`${props.b.smtp.host}:${props.b.smtp.port}`)
          : m.melden_nur_webhooks(),
      },
      ...(props.b.smtp
        ? [
            { name: m.melden_sicherheit(), wert: SICHERHEIT[props.b.smtp.sicherheit]() },
            { name: m.melden_absender(), wert: mono(props.b.smtp.absender) },
            { name: m.melden_benutzer(), wert: mono(props.b.smtp.benutzer ?? "–") },
            {
              name: m.melden_passwort(),
              wert: props.b.smtp.passwortGesetzt ? m.inst_wert_gesetzt() : m.einst_nicht_gesetzt(),
            },
          ]
        : []),
      { name: m.einst_ruhezeit(), wert: ruhezeitText(props.b) },
    ]}
  />
);

const feld =
  "h-8 w-full rounded-lg border border-input bg-background px-2.5 focus-visible:outline-2 focus-visible:outline-foreground";

const SicherheitWahl = (props: { wert: Sicherheit }) => {
  const id = createUniqueId();
  return (
    <div class="grid gap-1.5">
      <label for={id} class="text-xs font-medium">
        {m.melden_sicherheit()}
      </label>
      <select id={id} name="sicherheit" class={feld} value={props.wert}>
        <For each={["starttls", "tls", "keine"] as const}>
          {(s) => <option value={s}>{SICHERHEIT[s]()}</option>}
        </For>
      </select>
    </div>
  );
};

/** What the form's fields say, as the Zentrale takes it */
const aenderung = (w: Record<string, string>): EinstellungenEingabe => ({
  smtp: w.host
    ? {
        host: w.host.toLowerCase(),
        port: Number(w.port),
        sicherheit: (w.sicherheit ?? "starttls") as Sicherheit,
        benutzer: w.benutzer ?? null,
        absender: w.absender ?? "",
        passwort: w.passwort || undefined,
      }
    : null,
  ruhezeit: w.von && w.bis ? { von: w.von, bis: w.bis } : null,
});

/** Exactly one of the two times is filled: the Zentrale would take that as no quiet hours at all */
const ruhezeitUnvollstaendig = (w: Record<string, string>) => Boolean(w.von) !== Boolean(w.bis);

const Ruhezeit = (props: { von: string | undefined; bis: string | undefined }) => (
  <div class="grid gap-4 sm:grid-cols-2">
    <Input
      label={m.melden_ruhe_von()}
      // i18n-ignore: the form field name aenderung() reads, no text
      name="von"
      type="time"
      value={props.von ?? ""}
    />
    <Input
      label={m.melden_ruhe_bis()}
      name="bis"
      type="time"
      value={props.bis ?? ""}
      hint={m.melden_ruhe_hinweis()}
    />
  </div>
);

export const VersandFormular = (props: {
  b: Benachrichtigungen;
  gespeichert: () => Promise<unknown>;
}) => {
  const speicher = createSpeicher();
  // the fields change only when the saved values do: a reload of the recipients hands over a new
  // object with the same values and must not write over what is typed
  const gleich = <T,>(a: T, b: T) => JSON.stringify(a) === JSON.stringify(b);
  const smtp = createMemo(() => props.b.smtp, { equals: gleich });
  const ruhezeit = createMemo(() => props.b.ruhezeit, { equals: gleich });
  const senden = async (w: Record<string, string>, formular: HTMLFormElement) => {
    if (ruhezeitUnvollstaendig(w)) return m.melden_ruhe_unvollstaendig();
    const antwort = await benachrichtigungsQuelle().setzen(aenderung(w));
    if (!antwort.ok) return fehlerText(antwort);
    // the password stays in the Zentrale; the field starts empty again, as after a reload
    const passwort = formular.elements.namedItem("passwort");
    if (passwort instanceof HTMLInputElement) passwort.value = "";
    await props.gespeichert(); // the form stays inert until the reload landed
    return "";
  };
  return (
    <>
      {/* only what the form shows: a reload of the recipients must not reset its saved state */}
      <Speicherformular
        speicher={speicher}
        daten={() => [smtp(), ruhezeit()]}
        class="max-w-xl gap-4"
        senden={senden}
      >
        <div class="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <Input
            label={m.einst_smtp()}
            name="host"
            autocomplete="off"
            placeholder={m.melden_host_platzhalter()}
            value={smtp()?.host ?? ""}
            hint={m.melden_host_hinweis()}
          />
          <Input
            label={m.melden_port()}
            name="port"
            type="number"
            min={1}
            max={65535}
            value={String(smtp()?.port ?? 587)}
          />
        </div>
        <SicherheitWahl wert={smtp()?.sicherheit ?? "starttls"} />
        <Input
          label={m.melden_absender()}
          name="absender"
          type="email"
          autocomplete="off"
          value={smtp()?.absender ?? ""}
        />
        <div class="grid gap-4 sm:grid-cols-2">
          <Input
            label={m.melden_benutzer()}
            name="benutzer"
            autocomplete="off"
            value={smtp()?.benutzer ?? ""}
            hint={m.melden_benutzer_hinweis()}
          />
          <Input
            label={m.melden_passwort()}
            name="passwort"
            type="password"
            autocomplete="off"
            hint={smtp()?.passwortGesetzt ? m.melden_passwort_gesetzt() : m.melden_passwort_neu()}
          />
        </div>
        <Ruhezeit von={ruhezeit()?.von} bis={ruhezeit()?.bis} />
      </Speicherformular>
      <VerwerfenDialog speicher={speicher} bereich={m.einst_melden()} />
    </>
  );
};
