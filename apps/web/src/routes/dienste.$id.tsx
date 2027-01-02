import type { MonatsVerfuegbarkeit } from "@steuerzentrale/planung";
import { Button, Icon, m } from "@steuerzentrale/ui";
import { ExternalLink, Pencil, Trash2 } from "@steuerzentrale/ui/icons";
import { createFileRoute, useNavigate } from "@tanstack/solid-router";
import { createMemo, createSignal, For, Loading, refresh, Show } from "solid-js";
import { aussenText, quelleVon } from "../daten/dienste.ts";
import { type Dienst, type Quelle, zentrale } from "../daten/zentrale.ts";
import { datum, monatName, zeitpunkt } from "../format/zeit.ts";
import { Fehler, fehlerText } from "../seiten/anmeldung-teile.tsx";
import { DienstDialog, DienstEntfernen } from "../seiten/dienst-dialoge.tsx";
import { DienstZeichen, sicherungText, speicherText, verfuegbarText } from "../seiten/dienste.tsx";
import { NurInhaber } from "../seiten/recht.tsx";
import { Angaben, Karte, KartenInhalt, KartenKopf } from "../teile/karte.tsx";
import { Ereignisliste } from "../teile/listen.tsx";
import { NichtGefunden } from "../teile/nicht-gefunden.tsx";
import { Seitenweise } from "../teile/seitenweise.tsx";
import { Reihe, Tabelle } from "../teile/tabelle.tsx";

/** One service: what is known of it now, its availability per month and what happened to it */

const Kopf = (props: { d: Dienst; q: Quelle | undefined }) => (
  <div class="flex flex-wrap items-end justify-between gap-4">
    <div class="grid min-w-0 justify-items-start gap-2">
      <h1 class="text-2xl font-semibold tracking-tight break-words">{props.d.name}</h1>
      <DienstZeichen d={props.d} q={props.q} />
    </div>
    <a
      href={props.d.adresse}
      target="_blank"
      rel="noreferrer"
      class="inline-flex min-w-0 items-center gap-1.5 font-mono text-xs break-all hover:underline"
    >
      {props.d.adresse}
      <Icon icon={ExternalLink} size={13} class="shrink-0" />
    </a>
  </div>
);

const Jetzt = (props: { d: Dienst; q: Quelle | undefined }) => (
  <Karte>
    <KartenKopf titel={m.dienst_jetzt()} />
    <KartenInhalt>
      <Angaben
        zeilen={[
          { name: m.dienst_aussen(), wert: aussenText(props.d) },
          {
            name: m.dienst_geprueft(),
            wert: props.d.aussen
              ? zeitpunkt(props.d.aussen.geprueftAm, zentrale().jetzt())
              : m.dienst_noch_nicht_geprueft(),
          },
          { name: m.dienst_feld_pfad(), wert: props.d.pfad },
          {
            name: m.dienst_zertifikat(),
            wert: props.d.zertifikatBis === null ? "–" : datum(props.d.zertifikatBis),
          },
          { name: m.server(), wert: props.q?.name ?? m.dienst_von_hand() },
          { name: m.dienst_version(), wert: props.d.meldung?.version ?? "–" },
          { name: m.dienst_backup(), wert: sicherungText(props.d) },
          { name: m.dienst_speicher(), wert: speicherText(props.d) },
        ]}
      />
    </KartenInhalt>
  </Karte>
);

const monat = (v: MonatsVerfuegbarkeit) =>
  monatName(`${v.jahr}-${String(v.monat).padStart(2, "0")}`);

const Monate = (props: { id: string }) => {
  const antwort = createMemo(() => zentrale().verfuegbarkeit(props.id));
  const monate = () => {
    const a = antwort();
    return a.ok ? a.daten.filter((v) => v.gemessen > 0) : [];
  };
  const fehler = () => {
    const a = antwort();
    return a.ok ? "" : fehlerText(a);
  };
  return (
    <Karte class="overflow-hidden">
      <KartenKopf titel={m.dienst_verfuegbarkeit()} text={m.dienst_verfuegbarkeit_text()} />
      <div class="border-t">
        <Loading fallback={<p class="p-5 text-muted-foreground">{m.liste_laedt()}</p>}>
          <Show
            when={antwort().ok}
            fallback={
              <div class="p-5">
                <Fehler text={fehler()} />
              </div>
            }
          >
            <Tabelle
              name={m.dienst_verfuegbarkeit()}
              rahmen={false}
              minBreite={280}
              leer={m.dienst_noch_nicht_geprueft()}
              anzahl={monate().length}
              spalten={[
                { name: m.dienst_monat() },
                { name: m.dienst_verfuegbarkeit(), class: "text-right" },
              ]}
            >
              <For each={monate()}>
                {(v) => (
                  <Reihe>
                    <td>{monat(v)}</td>
                    <td class="text-right tabular-nums">{verfuegbarText(v)}</td>
                  </Reihe>
                )}
              </For>
            </Tabelle>
          </Show>
        </Loading>
      </div>
    </Karte>
  );
};

const Verlauf = (props: { id: string }) => (
  <Karte>
    <KartenKopf titel={m.nav_ereignisse()} />
    <KartenInhalt class="grid gap-4">
      <Seitenweise
        laden={(weiter) => zentrale().ereignisse({ ziel: [`dienst:${props.id}`] }, weiter)}
        ladenText={m.ereig_laden()}
        zeigen={(eintraege) => <Ereignisliste ereignisse={eintraege()} />}
      />
    </KartenInhalt>
  </Karte>
);

/** Changing and removing; a service its server reports is changed there, not here */
const Verwalten = (props: { d: Dienst; geaendert: () => void }) => {
  const navigate = useNavigate();
  const [offen, setOffen] = createSignal<"aendern" | "entfernen">();
  const zu = () => setOffen(undefined);
  return (
    <NurInhaber>
      <Show
        when={props.d.quelleId === null}
        fallback={<p class="text-xs text-muted-foreground">{m.dienst_gemeldet_text()}</p>}
      >
        <div class="flex gap-2">
          <Button onClick={() => setOffen("aendern")}>
            <Icon icon={Pencil} size={13} />
            {m.dienst_knopf_aendern()}
          </Button>
          <Button onClick={() => setOffen("entfernen")}>
            <Icon icon={Trash2} size={13} />
            {m.dienst_knopf_entfernen()}
          </Button>
        </div>
        <DienstDialog
          open={offen() === "aendern"}
          dienst={props.d}
          onClose={zu}
          gespeichert={() => {
            zu();
            props.geaendert();
          }}
        />
        <DienstEntfernen
          dienst={offen() === "entfernen" ? props.d : undefined}
          onClose={zu}
          entfernt={() => void navigate({ to: "/" })}
        />
      </Show>
    </NurInhaber>
  );
};

const Seite = () => {
  const param = Route.useParams();
  const antwort = createMemo(() => zentrale().uebersicht());
  const gelesen = () => {
    const a = antwort();
    const d = a.ok ? a.daten.dienste.find((d) => d.id === param().id) : undefined;
    return a.ok && d ? { d, q: quelleVon(a.daten, d) } : undefined;
  };
  const fehler = () => {
    const a = antwort();
    return a.ok ? "" : fehlerText(a);
  };
  return (
    <Loading fallback={<p class="text-muted-foreground">{m.liste_laedt()}</p>}>
      <Show
        when={gelesen()}
        fallback={
          <Show when={fehler()} fallback={<NichtGefunden />}>
            {(text) => <Fehler text={text()} />}
          </Show>
        }
      >
        {(g) => (
          <div class="grid gap-6">
            <Kopf d={g().d} q={g().q} />
            <Verwalten d={g().d} geaendert={() => refresh(antwort)} />
            <div class="grid items-start gap-4 lg:grid-cols-2">
              <Jetzt d={g().d} q={g().q} />
              <Monate id={g().d.id} />
            </div>
            <Verlauf id={g().d.id} />
          </div>
        )}
      </Show>
    </Loading>
  );
};

export const Route = createFileRoute("/dienste/$id")({ component: Seite });
