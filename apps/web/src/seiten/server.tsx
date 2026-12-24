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
import { Reihe, Tabelle } from "../teile/tabelle.tsx";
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

const Zeile = (props: { q: Quelle }) => (
  <Reihe class="[&>td]:align-middle">
    <td class="font-medium">{props.q.name}</td>
    <td>
      <Zustand {...zeichen(props.q)} />
    </td>
    <td class="whitespace-nowrap text-muted-foreground">
      {props.q.gemeldetAm === null ? "–" : vor(props.q.gemeldetAm, zentrale().jetzt())}
    </td>
    <td>
      <ul class="grid gap-0.5 text-xs text-muted-foreground">
        <For each={props.q.pruefungen}>
          {(p) => (
            <li class={{ "font-medium text-foreground": !p.ok }}>
              {p.name}: {p.text}
            </li>
          )}
        </For>
      </ul>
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
  >
    <For each={props.quellen}>{(q) => <Zeile q={q} />}</For>
  </Tabelle>
);
