import { getLocale, type Locale, locales, m, setLocale } from "@steuerzentrale/ui";
import { createMemo, createUniqueId, For, Loading, Show } from "solid-js";
import { zentrale } from "../daten/zentrale.ts";
import { datum } from "../format/zeit.ts";
import { rolleName } from "../rahmen/seitenleiste.tsx";
import { aktuellesThema, THEMEN, type Thema, waehleThema } from "../rahmen/theme.ts";
import { Karte, KartenInhalt, KartenKopf } from "../teile/karte.tsx";
import { Reihe, Tabelle } from "../teile/tabelle.tsx";
import { Fehler, fehlerText } from "./anmeldung-teile.tsx";

/** The operator's members with their roles, from the Zentrale (GET /api/v1/mitglieder) */
export const Konten = () => {
  const antwort = createMemo(() => zentrale().mitglieder());
  const liste = () => {
    const a = antwort();
    return a.ok ? a.daten : [];
  };
  const fehler = () => {
    const a = antwort();
    return a.ok ? "" : fehlerText(a);
  };
  return (
    <Karte class="overflow-hidden">
      <KartenKopf titel={m.einst_konten()} text={m.einst_konten_text()} />
      <div class="border-t">
        <Loading fallback={<p class="p-5 text-muted-foreground">{m.einst_konten_laden()}</p>}>
          <Show
            when={antwort().ok}
            fallback={
              <div class="p-5">
                <Fehler text={fehler()} />
              </div>
            }
          >
            <Tabelle
              name={m.einst_konten()}
              rahmen={false}
              minBreite={560}
              leer={m.einst_konten_keine()}
              anzahl={liste().length}
              spalten={[
                { name: m.einst_name() },
                { name: m.anm_email() },
                { name: m.einst_rolle() },
                { name: m.einst_mitglied_seit() },
              ]}
            >
              <For each={liste()}>
                {(k) => (
                  <Reihe>
                    <td class="font-medium">{k.name}</td>
                    <td class="font-mono text-xs">{k.email}</td>
                    <td class="text-xs">{rolleName(k.rolle)}</td>
                    <td class="text-xs text-muted-foreground">{datum(k.angelegtAm)}</td>
                  </Reihe>
                )}
              </For>
            </Tabelle>
          </Show>
        </Loading>
      </div>
      <p class="p-5 pt-4 text-xs text-muted-foreground">{m.einst_rollen()}</p>
    </Karte>
  );
};

const THEMA_NAMEN: Record<Thema, () => string> = {
  system: () => m.thema_system(),
  hell: () => m.thema_hell(),
  dunkel: () => m.thema_dunkel(),
};

/** Each language under its own name ("Deutsch", "English"), from the browser's Intl */
const sprachName = (locale: Locale) =>
  new Intl.DisplayNames([locale], { type: "language" }).of(locale) ?? locale;

const feld =
  "h-8 w-full rounded-lg border border-input bg-background px-2.5 focus-visible:outline-2 focus-visible:outline-foreground";

export const Darstellung = () => {
  const themaId = createUniqueId();
  const spracheId = createUniqueId();
  return (
    <Karte>
      <KartenKopf titel={m.einst_darstellung()} text={m.einst_darstellung_text()} />
      <KartenInhalt class="grid max-w-sm gap-4">
        <div class="grid gap-1.5">
          <label for={themaId} class="text-xs font-medium">
            {m.thema_label()}
          </label>
          <select
            id={themaId}
            class={feld}
            value={aktuellesThema()}
            onChange={(event) => waehleThema(event.currentTarget.value as Thema)}
          >
            <For each={THEMEN}>{(t) => <option value={t}>{THEMA_NAMEN[t]()}</option>}</For>
          </select>
        </div>
        <div class="grid gap-1.5">
          <label for={spracheId} class="text-xs font-medium">
            {m.sprache_label()}
          </label>
          <select
            id={spracheId}
            class={feld}
            value={getLocale()}
            onChange={(event) => setLocale(event.currentTarget.value as Locale)}
          >
            <For each={locales}>
              {(locale) => (
                <option value={locale} lang={locale}>
                  {sprachName(locale)}
                </option>
              )}
            </For>
          </select>
        </div>
      </KartenInhalt>
    </Karte>
  );
};
