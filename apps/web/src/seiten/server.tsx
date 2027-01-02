import { m } from "@steuerzentrale/ui";
import {
  CircleCheck,
  CircleHelp,
  CircleX,
  type IconNode,
  TriangleAlert,
} from "@steuerzentrale/ui/icons";
import { For } from "solid-js";
import { type Quelle, zentrale } from "../daten/zentrale.ts";
import { vor } from "../format/zeit.ts";
import { Eintrag, Liste, Reihe, Tabelle } from "../teile/tabelle.tsx";
import { Zustand } from "../teile/zeichen.tsx";

/** The servers that report: when the last report came and what each checked itself */

const zeichen = (q: Quelle): { icon: IconNode; farbe: string; text: string } => {
  if (q.gemeldetAm === null)
    return { icon: CircleHelp, farbe: "text-muted-foreground", text: m.server_noch_nicht() };
  if (q.still) return { icon: CircleX, farbe: "text-destructive", text: m.server_still() };
  return q.pruefungen.some((p) => !p.ok)
    ? { icon: TriangleAlert, farbe: "text-warn", text: m.server_pruefen() }
    : { icon: CircleCheck, farbe: "text-ok", text: m.server_gut() };
};

const Pruefungen = (props: { q: Quelle }) => (
  <ul class="grid gap-0.5 text-xs text-muted-foreground">
    <For each={props.q.pruefungen}>
      {(p) => (
        <li class={{ "font-medium text-foreground": !p.ok }}>
          {p.name}: {p.text}
        </li>
      )}
    </For>
  </ul>
);

const gemeldetText = (q: Quelle): string =>
  q.gemeldetAm === null ? "–" : vor(q.gemeldetAm, zentrale().jetzt());

const Zeile = (props: { q: Quelle }) => (
  <Reihe class="[&>td]:align-middle">
    <td class="font-medium">{props.q.name}</td>
    <td>
      <Zustand {...zeichen(props.q)} />
    </td>
    <td class="whitespace-nowrap text-muted-foreground">{gemeldetText(props.q)}</td>
    <td>
      <Pruefungen q={props.q} />
    </td>
  </Reihe>
);

export const ServerTabelle = (props: { quellen: Quelle[] }) => (
  <Tabelle
    name={m.nav_server()}
    spalten={[
      { name: m.server() },
      { name: m.dienst_zustand() },
      { name: m.server_gemeldet() },
      { name: m.server_pruefungen() },
    ]}
    minBreite={640}
    leer=""
    anzahl={props.quellen.length}
    liste={() => (
      <Liste name={m.nav_server()}>
        <For each={props.quellen} keyed={(q) => q.id}>
          {(q) => (
            <Eintrag
              name={<span class="text-base/6 font-semibold break-words">{q().name}</span>}
              badge={<Zustand {...zeichen(q())} />}
              angaben={[
                { name: m.server_gemeldet(), wert: gemeldetText(q()) },
                { name: m.server_pruefungen(), wert: <Pruefungen q={q()} /> },
              ]}
            />
          )}
        </For>
      </Liste>
    )}
  >
    <For each={props.quellen} keyed={(q) => q.id}>
      {(q) => <Zeile q={q()} />}
    </For>
  </Tabelle>
);
