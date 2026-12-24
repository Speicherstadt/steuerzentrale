import { Button, Icon, m } from "@steuerzentrale/ui";
import { CircleAlert, CircleCheck, Plus } from "@steuerzentrale/ui/icons";
import { createFileRoute } from "@tanstack/solid-router";
import { createMemo, createSignal, For, Loading, onSettled, refresh, Show } from "solid-js";
import { befundeGeordnet } from "../daten/dienste.ts";
import { type OffenerBefund, type Uebersicht, zentrale } from "../daten/zentrale.ts";
import { uhrzeit, zeitpunkt } from "../format/zeit.ts";
import { Fehler, fehlerText } from "../seiten/anmeldung-teile.tsx";
import { DienstDialog } from "../seiten/dienst-dialoge.tsx";
import { DiensteTabelle } from "../seiten/dienste.tsx";
import { inhaberRecht } from "../seiten/recht.tsx";
import { ServerTabelle } from "../seiten/server.tsx";
import { Karte, KartenInhalt, KartenKopf } from "../teile/karte.tsx";
import { SchwereSymbol } from "../teile/listen.tsx";
import { ZuDienst, ZuServern } from "../teile/verweise.tsx";

/**
 * The overview (docs/uebersicht.md) answers one question: does anything need me? What does, then
 * every service and every server that reports. It reads itself anew every minute.
 */

const AUFFRISCHEN_MS = 60_000;

const Urteil = (props: { n: number }) => (
  <div class="flex items-start gap-4">
    <Show
      when={props.n > 0}
      fallback={<Icon icon={CircleCheck} size={34} class="mt-0.5 shrink-0 text-ok" />}
    >
      <Icon icon={CircleAlert} size={34} class="mt-0.5 shrink-0 text-destructive" />
    </Show>
    <div class="grid gap-1">
      <h2 class="text-2xl font-semibold tracking-tight lg:text-[1.75rem]">
        {props.n === 0
          ? m.uebersicht_urteil_nichts()
          : props.n === 1
            ? m.uebersicht_urteil_eins()
            : m.uebersicht_urteil({ n: props.n })}
      </h2>
      <p class="text-muted-foreground">
        {m.uebersicht_stand({ zeit: uhrzeit(zentrale().jetzt()) })}
      </p>
    </div>
  </div>
);

const Befund = (props: { b: OffenerBefund }) => {
  const id = () => props.b.ziel.slice(props.b.ziel.indexOf(":") + 1);
  return (
    <li class="flex min-w-0 items-start gap-3 py-3">
      <SchwereSymbol schwere={props.b.schwere} />
      <p class="min-w-0 flex-1 pt-1 font-medium break-words">
        <Show
          when={props.b.ziel.startsWith("dienst:")}
          fallback={<ZuServern>{props.b.text}</ZuServern>}
        >
          <ZuDienst id={id()}>{props.b.text}</ZuDienst>
        </Show>
      </p>
      <span class="shrink-0 pt-1.5 text-xs tabular-nums text-muted-foreground">
        {m.uebersicht_seit({ zeit: zeitpunkt(props.b.seit, zentrale().jetzt()) })}
      </span>
    </li>
  );
};

const Befunde = (props: { befunde: OffenerBefund[] }) => (
  <Show when={props.befunde.length > 0}>
    <Karte>
      <KartenKopf titel={m.uebersicht_befunde()} />
      <KartenInhalt>
        <ul class="divide-y">
          <For each={befundeGeordnet(props.befunde)}>{(b) => <Befund b={b} />}</For>
        </ul>
      </KartenInhalt>
    </Karte>
  </Show>
);

const Inhalt = (props: { u: Uebersicht; darf: boolean; neu: () => void }) => (
  <>
    <Urteil n={props.u.befunde.length} />
    <Befunde befunde={props.u.befunde} />
    <section class="grid gap-3">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <h2 class="text-base font-semibold">{m.dienste_titel()}</h2>
        <Show when={props.darf}>
          <Button onClick={() => props.neu()}>
            <Icon icon={Plus} size={14} />
            {m.dienst_anlegen_titel()}
          </Button>
        </Show>
      </div>
      <DiensteTabelle u={props.u} />
    </section>
    <Show when={props.u.quellen.length > 0}>
      <section class="grid gap-3">
        <h2 class="text-base font-semibold">{m.nav_server()}</h2>
        <ServerTabelle quellen={props.u.quellen} />
      </section>
    </Show>
  </>
);

const Seite = () => {
  const antwort = createMemo(() => zentrale().uebersicht());
  const darf = inhaberRecht();
  const [neu, setNeu] = createSignal(false);
  onSettled(() => {
    const takt = setInterval(() => {
      if (!document.hidden) refresh(antwort);
    }, AUFFRISCHEN_MS);
    return () => clearInterval(takt);
  });
  const daten = () => {
    const a = antwort();
    return a.ok ? a.daten : undefined;
  };
  const fehler = () => {
    const a = antwort();
    return a.ok ? "" : fehlerText(a);
  };
  return (
    <div class="grid gap-6">
      <h1 class="sr-only">{m.nav_uebersicht()}</h1>
      <Loading fallback={<p class="text-muted-foreground">{m.uebersicht_laden()}</p>}>
        <Fehler text={fehler()} />
        <Show when={daten()}>
          {(u) => <Inhalt u={u()} darf={darf()} neu={() => setNeu(true)} />}
        </Show>
      </Loading>
      <DienstDialog
        open={neu()}
        onClose={() => setNeu(false)}
        gespeichert={() => {
          setNeu(false);
          refresh(antwort);
        }}
      />
    </div>
  );
};

export const Route = createFileRoute("/")({ component: Seite });
