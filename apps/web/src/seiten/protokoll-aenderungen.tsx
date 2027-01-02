import { m } from "@steuerzentrale/ui";
import { For } from "solid-js";
import { type Akteur, type AuditEintrag, zentrale } from "../daten/zentrale.ts";
import { zeitpunkt } from "../format/zeit.ts";
import { Seitenweise } from "../teile/seitenweise.tsx";
import { Reihe, Tabelle } from "../teile/tabelle.tsx";
import { ZielLink } from "../teile/verweise.tsx";

/** Every write with actor, time and target; append-only, newest first, page by page */

const wer = (a: Akteur) => (a.art === "zentrale" ? m.audit_zentrale({ wer: a.id }) : a.name);

const Eintraege = (props: { eintraege: AuditEintrag[] }) => (
  <Tabelle
    name={m.audit_tabelle()}
    minBreite={880}
    leer={m.audit_leer()}
    anzahl={props.eintraege.length}
    spalten={[
      { name: m.audit_spalte_zeit() },
      { name: m.audit_spalte_wer() },
      { name: m.audit_spalte_aktion() },
      { name: m.audit_spalte_ziel() },
      { name: m.audit_spalte_grund() },
    ]}
  >
    <For each={props.eintraege}>
      {(e) => (
        <Reihe>
          <td class="text-xs whitespace-nowrap tabular-nums">
            {zeitpunkt(e.zeitpunkt, zentrale().jetzt())}
          </td>
          <td class="text-xs">{wer(e.akteur)}</td>
          <td class="font-mono text-xs font-medium">{e.aktion}</td>
          <td class="text-xs">
            <ZielLink ziel={e.ziel} verweis={e.verweis} />
          </td>
          <td class="text-xs text-muted-foreground">{e.grund}</td>
        </Reihe>
      )}
    </For>
  </Tabelle>
);

/** The tab "Änderungen" of the Protokoll (routes/protokoll.tsx) */
export const Aenderungen = () => (
  <Seitenweise
    laden={(weiter) => zentrale().audit(weiter)}
    ladenText={m.audit_laden()}
    zeigen={(eintraege) => <Eintraege eintraege={eintraege()} />}
  />
);
