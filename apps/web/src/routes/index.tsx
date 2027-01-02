import { Button, Icon, m } from "@steuerzentrale/ui";
import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  type IconNode,
  Plus,
  TriangleAlert,
} from "@steuerzentrale/ui/icons";
import { createFileRoute } from "@tanstack/solid-router";
import { createMemo, createSignal, For, Loading, onSettled, refresh, Show } from "solid-js";
import { befundeGeordnet, type Lage, lage } from "../daten/dienste.ts";
import { type OffenerBefund, type Uebersicht, zentrale } from "../daten/zentrale.ts";
import { uhrzeit, zeitpunkt } from "../format/zeit.ts";
import { Fehler, fehlerText } from "../seiten/anmeldung-teile.tsx";
import { DienstDialog } from "../seiten/dienst-dialoge.tsx";
import { DiensteTabelle } from "../seiten/dienste.tsx";
import { inhaberRecht } from "../seiten/recht.tsx";
import { ServerTabelle } from "../seiten/server.tsx";
import { Karte } from "../teile/karte.tsx";
import { SchwereSymbol } from "../teile/listen.tsx";
import { ZuDienst, ZuServern } from "../teile/verweise.tsx";

/**
 * The overview (docs/uebersicht.md) answers one question: does anything need me? What does, then
 * every service and every server that reports. It reads itself anew every minute.
 */

const AUFFRISCHEN_MS = 60_000;

const URTEIL: Record<Lage["art"], { icon: IconNode; farbe: string }> = {
  befunde: { icon: TriangleAlert, farbe: "text-warn" },
  gestoert: { icon: CircleAlert, farbe: "text-destructive" },
  ungeprueft: { icon: CircleHelp, farbe: "text-muted-foreground" },
  leer: { icon: CircleHelp, farbe: "text-muted-foreground" },
  gut: { icon: CircleCheck, farbe: "text-ok" },
};

const urteilText = (l: Lage): string => {
  if (l.art === "gut") return m.uebersicht_urteil_nichts();
  if (l.art === "leer") return m.urteil_leer();
  if (l.art === "gestoert")
    return l.n === 1 ? m.urteil_gestoert_eins() : m.urteil_gestoert({ n: l.n });
  if (l.art === "ungeprueft")
    return l.n === 1 ? m.urteil_ungeprueft_eins() : m.urteil_ungeprueft({ n: l.n });
  return l.n === 1 ? m.uebersicht_urteil_eins() : m.uebersicht_urteil({ n: l.n });
};

const Urteil = (props: { u: Uebersicht; gelesenAm: number }) => {
  const l = () => lage(props.u);
  const zeichen = () => {
    const jetzt = l();
    return URTEIL[jetzt.art === "befunde" && jetzt.fehler ? "gestoert" : jetzt.art];
  };
  return (
    <div class="flex items-start gap-4">
      <Icon icon={zeichen().icon} size={34} class={`mt-0.5 shrink-0 ${zeichen().farbe}`} />
      <div class="grid gap-1">
        <h2 class="text-2xl font-semibold tracking-tight lg:text-[1.75rem]">{urteilText(l())}</h2>
        <p class="text-muted-foreground">
          {m.uebersicht_stand({ zeit: uhrzeit(props.gelesenAm) })}
        </p>
      </div>
    </div>
  );
};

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
      <ul class="divide-y px-5 py-2">
        <For each={befundeGeordnet(props.befunde)} keyed={(b) => `${b.ziel} ${b.art} ${b.merkmal}`}>
          {(b) => <Befund b={b()} />}
        </For>
      </ul>
    </Karte>
  </Show>
);

/** The servers come with the data, after the router looked for the anchor of a link to them */
const zumAnker = (el: HTMLElement) => {
  if (location.hash.endsWith("#server")) queueMicrotask(() => el.scrollIntoView());
};

const Inhalt = (props: { u: Uebersicht; gelesenAm: number; darf: boolean; neu: () => void }) => (
  <>
    <Urteil u={props.u} gelesenAm={props.gelesenAm} />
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
      <section id="server" class="grid scroll-mt-20 gap-3" ref={zumAnker}>
        <h2 class="text-base font-semibold">{m.nav_server()}</h2>
        <ServerTabelle quellen={props.u.quellen} />
      </section>
    </Show>
  </>
);

const Seite = () => {
  const antwort = createMemo(async () => {
    const a = await zentrale().uebersicht();
    return { ...a, gelesenAm: zentrale().jetzt() };
  });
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
    return a.ok ? a : undefined;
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
          {(a) => (
            <Inhalt
              u={a().daten}
              gelesenAm={a().gelesenAm}
              darf={darf()}
              neu={() => setNeu(true)}
            />
          )}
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
