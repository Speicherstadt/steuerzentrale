import { m } from "@steuerzentrale/ui";
import { CircleCheck, CircleHelp, CircleX, type IconNode, Lock } from "@steuerzentrale/ui/icons";
import { For } from "solid-js";
import {
  geordnet,
  prozentVon,
  quelleVon,
  type Stufe,
  stufe,
  zustandText,
} from "../daten/dienste.ts";
import { type Dienst, type Quelle, type Uebersicht, zentrale } from "../daten/zentrale.ts";
import { gbAusBytes, prozent } from "../format/zahl.ts";
import { vor } from "../format/zeit.ts";
import { Eintrag, EintragVerweis, Liste, Reihe, Tabelle } from "../teile/tabelle.tsx";
import { ZuDienst } from "../teile/verweise.tsx";
import { Zustand } from "../teile/zeichen.tsx";

/** Every service with its state, version, last backup, storage and availability, a list on a phone */

const ZEICHEN: Record<Stufe, { icon: IconNode; farbe: string }> = {
  gestoert: { icon: CircleX, farbe: "text-destructive" },
  unbekannt: { icon: CircleHelp, farbe: "text-muted-foreground" },
  gesperrt: { icon: Lock, farbe: "text-muted-foreground" },
  gut: { icon: CircleCheck, farbe: "text-ok" },
};

export const DienstZeichen = (props: { d: Dienst; q: Quelle | undefined }) => {
  const zeichen = () => ZEICHEN[stufe(props.d, props.q)];
  return (
    <Zustand icon={zeichen().icon} farbe={zeichen().farbe} text={zustandText(props.d, props.q)} />
  );
};

export const sicherungText = (d: Dienst): string => {
  if (!d.meldung) return "–";
  return d.meldung.sicherungAm === null
    ? m.dienst_kein_backup()
    : vor(d.meldung.sicherungAm, zentrale().jetzt());
};

export const speicherText = (d: Dienst): string => {
  const bytes = d.meldung?.speicherBytes ?? null;
  return bytes === null ? "–" : gbAusBytes(bytes);
};

export const verfuegbarText = (v: Dienst["verfuegbarkeit"]): string => {
  const p = prozentVon(v);
  return p === undefined ? "–" : prozent(p, 2);
};

const Zeile = (props: { d: Dienst; q: Quelle | undefined }) => (
  <Reihe class="[&>td]:align-middle">
    <td>
      <ZuDienst id={props.d.id} class="font-medium">
        {props.d.name}
      </ZuDienst>
      <span class="block font-mono text-xs text-muted-foreground">
        {props.d.adresse.replace("https://", "")}
      </span>
    </td>
    <td>
      <DienstZeichen d={props.d} q={props.q} />
    </td>
    <td class="text-muted-foreground">{props.q?.name ?? "–"}</td>
    <td class="font-mono text-xs">{props.d.meldung?.version ?? "–"}</td>
    <td class="whitespace-nowrap text-muted-foreground">{sicherungText(props.d)}</td>
    <td class="whitespace-nowrap text-right tabular-nums text-muted-foreground">
      {speicherText(props.d)}
    </td>
    <td class="whitespace-nowrap text-right tabular-nums text-muted-foreground">
      {verfuegbarText(props.d.verfuegbarkeit)}
    </td>
  </Reihe>
);

export const DiensteTabelle = (props: { u: Uebersicht }) => {
  const dienste = () => geordnet(props.u);
  return (
    <Tabelle
      name={m.dienste_titel()}
      spalten={[
        { name: m.dienst() },
        { name: m.dienst_zustand() },
        { name: m.server() },
        { name: m.dienst_version() },
        { name: m.dienst_backup() },
        { name: m.dienst_speicher(), class: "text-right" },
        { name: m.dienst_verfuegbarkeit(), class: "text-right" },
      ]}
      minBreite={900}
      leer={m.dienste_leer()}
      anzahl={dienste().length}
      liste={() => (
        <Liste name={m.dienste_titel()}>
          <For each={dienste()} keyed={(d) => d.id}>
            {(d) => (
              <Eintrag
                name={
                  <ZuDienst id={d().id} class={EintragVerweis}>
                    {d().name}
                  </ZuDienst>
                }
                badge={<DienstZeichen d={d()} q={quelleVon(props.u, d())} />}
                angaben={[
                  { name: m.dienst_version(), wert: d().meldung?.version ?? "–" },
                  { name: m.dienst_backup(), wert: sicherungText(d()) },
                ]}
              />
            )}
          </For>
        </Liste>
      )}
    >
      <For each={dienste()} keyed={(d) => d.id}>
        {(d) => <Zeile d={d()} q={quelleVon(props.u, d())} />}
      </For>
    </Tabelle>
  );
};
