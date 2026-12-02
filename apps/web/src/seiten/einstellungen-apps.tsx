import { m, Tabs } from "@steuerzentrale/ui";
import { createMemo, For, Loading, refresh, Show } from "solid-js";
import { installationenJeApp, werteGesetzt } from "../daten/app-werte.ts";
import { type BetreiberEinstellungen, einstellungenQuelle } from "../daten/einstellungen.ts";
import { einstellungenAus } from "../daten/einstellungs-formular.ts";
import { installationenQuelle } from "../daten/installationen.ts";
import { bestand } from "../daten/quelle.ts";
import { Angaben, Karte, KartenKopf } from "../teile/karte.tsx";
import { createSpeicher, type Speicher } from "../teile/speicher.ts";
import { Speicherformular, VerwerfenDialog } from "../teile/speicherleiste.tsx";
import { Fehler } from "./anmeldung-teile.tsx";
import { WertFeld } from "./app-wert-feld.tsx";
import { installationsFehler } from "./installieren-texte.ts";
import { MitInstallationsRecht } from "./recht.tsx";

/*
 * The section "Werte für Apps" of the settings (BAULISTE.md Z-404; the approved mockup
 * "Einstellungen"): the operator's values of each app it has installations of and whose newest
 * manifest has values of the operator, one app at a time, as a form from that manifest, saved with
 * one reason by the owner; a member sees them read-only. A secret shows only as set. A new
 * value reaches a running installation with "Einstellungen ändern" on its page, not by itself.
 */

const appName = (app: string) => bestand().apps.find((a) => a.id === app)?.name ?? app;

const NurLesen = (props: { e: BetreiberEinstellungen }) => (
  <div class="border-t pt-4">
    <Angaben
      zeilen={props.e.felder.map((f) => ({
        name: f.titel,
        wert: f.geheim
          ? props.e.gesetzt.includes(f.name)
            ? m.inst_wert_gesetzt()
            : m.einst_nicht_gesetzt()
          : String(props.e.werte[f.name] ?? m.inst_wert_fehlt()),
      }))}
    />
  </div>
);

/** `e` is read, not passed as a value, so new values do not rebuild the form */
const AppFormular = (props: {
  e: () => BetreiberEinstellungen;
  speicher: Speicher;
  gespeichert: () => Promise<unknown>;
}) => {
  const senden = async (werte: Record<string, string>, formular: HTMLFormElement) => {
    const antwort = await einstellungenQuelle().aendern(
      props.e().app,
      einstellungenAus(props.e().felder, werte, { aendern: true }),
    );
    if (!antwort.ok) return installationsFehler(antwort);
    // the form is not built anew: a secret typed stays in its field until it is emptied here
    for (const f of formular.querySelectorAll<HTMLInputElement>("input[type=password]"))
      f.value = "";
    await props.gespeichert(); // the form stays inert until the reload landed
    return "";
  };
  return (
    <Speicherformular speicher={props.speicher} daten={props.e} class="gap-0" senden={senden}>
      <For each={props.e().felder}>
        {(f) => <WertFeld f={f} bestand={{ werte: props.e().werte, gesetzt: props.e().gesetzt }} />}
      </For>
    </Speicherformular>
  );
};

/** "Gilt für alle 9 Installationen von Haben · 3 von 4 Werten gesetzt" */
const stand = (e: BetreiberEinstellungen, anzahl: number | undefined) => {
  const app = appName(e.app);
  const gilt =
    anzahl === undefined || anzahl === 0
      ? m.einst_werte_gilt_jede({ app })
      : anzahl === 1
        ? m.einst_werte_gilt_eins({ app })
        : m.einst_werte_gilt({ app, anzahl });
  return `${gilt} · ${m.einst_werte_gesetzt(werteGesetzt(e))}`;
};

/** Only apps whose manifest has values of the operator */
const mitFeldern = (liste: BetreiberEinstellungen[]) => liste.filter((e) => e.felder.length > 0);

const gleich = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

const AppReiter = (props: {
  liste: BetreiberEinstellungen[];
  anzahl: Map<string, number>;
  gespeichert: () => Promise<unknown>;
}) => {
  const speicher = createSpeicher();
  // the tabs stay the same objects while the apps do, so a save does not rebuild the panel (and
  // the status region with it)
  const apps = createMemo(() => props.liste.map((e) => e.app), { equals: gleich });
  const tabs = createMemo(() =>
    apps().map((app) => ({
      id: app,
      label: appName(app),
      content: () => {
        const e = () => props.liste.find((x) => x.app === app);
        return (
          <Show when={e()}>
            {(e) => (
              <MitInstallationsRecht sonst={<NurLesen e={e()} />}>
                <AppFormular e={e} speicher={speicher} gespeichert={props.gespeichert} />
              </MitInstallationsRecht>
            )}
          </Show>
        );
      },
    })),
  );
  return (
    <>
      <Tabs
        label={m.einst_werte_apps()}
        aside={(app) => {
          const e = props.liste.find((x) => x.app === app);
          return e ? stand(e, props.anzahl.get(app)) : null;
        }}
        tabs={tabs()}
        beforeChange={(_, proceed) => speicher.fragen(proceed)}
      />
      <VerwerfenDialog speicher={speicher} bereich={m.einst_nav_werte()} />
    </>
  );
};

export const AppWerte = () => {
  const antwort = createMemo(() => einstellungenQuelle().apps());
  const installationen = createMemo(() => installationenQuelle().liste());
  const liste = () => {
    const a = antwort();
    return a.ok ? mitFeldern(a.daten) : [];
  };
  const anzahl = () => {
    const a = installationen();
    return installationenJeApp(a.ok ? a.daten : []);
  };
  const fehler = () => {
    const a = antwort();
    return a.ok ? "" : installationsFehler(a);
  };
  return (
    <Karte>
      <KartenKopf titel={m.einst_nav_werte()} text={m.einst_werte_text()} />
      <div class="px-5 pb-5">
        <Loading fallback={<p class="text-muted-foreground">{m.inst_laden()}</p>}>
          <Fehler text={fehler()} />
          <Show
            when={liste().length > 0}
            fallback={<p class="text-muted-foreground">{m.einst_apps_leer()}</p>}
          >
            <AppReiter
              liste={liste()}
              anzahl={anzahl()}
              gespeichert={() => refresh(antwort).catch(() => undefined)}
            />
          </Show>
        </Loading>
      </div>
    </Karte>
  );
};
