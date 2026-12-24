import { Button, Dialog, Icon, Input, m } from "@steuerzentrale/ui";
import { Plus, RotateCw, Trash2 } from "@steuerzentrale/ui/icons";
import { createMemo, createSignal, For, Loading, refresh, Show } from "solid-js";
import type { Antwort } from "../anmeldung/api.ts";
import { type NeuesToken, type Quelle, zentrale } from "../daten/zentrale.ts";
import { zeitpunkt } from "../format/zeit.ts";
import { Karte, KartenKopf } from "../teile/karte.tsx";
import { Reihe, Tabelle } from "../teile/tabelle.tsx";
import { Fehler, fehlerText, felder } from "./anmeldung-teile.tsx";
import { inhaberRecht } from "./recht.tsx";

/*
 * The servers that report (docs/meldung.md): adding one or renewing its token shows the token once,
 * with what the server needs; removing one removes the services it reported.
 */

type Offen =
  | { art: "neu" }
  | { art: "erneuern"; quelle: Quelle }
  | { art: "entfernen"; quelle: Quelle }
  | { art: "token"; token: string };

const Knoepfe = (props: { zu: () => void; tun: string; gefahr?: boolean; laeuft: boolean }) => (
  <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
    <Button onClick={() => props.zu()}>{m.knopf_abbrechen()}</Button>
    <Button
      type="submit"
      variant={props.gefahr ? "destructive" : "primary"}
      disabled={props.laeuft}
    >
      {props.tun}
    </Button>
  </div>
);

/** One question with its button; `tun` answers with what comes next, or the refusal stays here */
const Frage = (props: {
  offen: Exclude<Offen, { art: "token" }>;
  zu: () => void;
  fertig: (token?: string) => void;
}) => {
  const [fehler, setFehler] = createSignal("");
  const [laeuft, setLaeuft] = createSignal(false);
  const tun = (name: string): Promise<Antwort<NeuesToken | unknown>> => {
    const o = props.offen;
    if (o.art === "neu") return zentrale().quelleAnlegen(name);
    if (o.art === "erneuern") return zentrale().tokenErneuern(o.quelle.id);
    return zentrale().quelleEntfernen(o.quelle.id);
  };
  const absenden = async (event: SubmitEvent) => {
    const { name = "" } = felder(event);
    setLaeuft(true);
    const a = await tun(name);
    setLaeuft(false);
    if (a.ok) props.fertig((a.daten as Partial<NeuesToken> | null)?.token);
    else setFehler(fehlerText(a));
  };
  const knopf = () =>
    ({
      neu: m.server_knopf_anlegen,
      erneuern: m.server_knopf_erneuern,
      entfernen: m.dienst_knopf_entfernen,
    })[props.offen.art]();
  return (
    <form class="grid gap-4" onSubmit={absenden}>
      <Show when={props.offen.art === "neu"}>
        <Input
          label={m.dienst_feld_name()}
          name="name"
          required
          maxlength={200}
          autocomplete="off"
        />
      </Show>
      <Fehler text={fehler()} />
      <Knoepfe
        zu={() => props.zu()}
        tun={knopf()}
        gefahr={props.offen.art !== "neu"}
        laeuft={laeuft()}
      />
    </form>
  );
};

const titel = (o: Offen | undefined): string => {
  if (o?.art === "erneuern") return m.server_erneuern_titel({ name: o.quelle.name });
  if (o?.art === "entfernen") return m.server_entfernen_titel({ name: o.quelle.name });
  return o?.art === "token" ? m.server_token_titel() : m.server_anlegen_titel();
};

const text = (o: Offen | undefined): string => {
  if (o?.art === "erneuern") return m.server_erneuern_text();
  if (o?.art === "entfernen") return m.server_entfernen_text();
  return o?.art === "token" ? m.server_token_text() : m.server_anlegen_text();
};

const Token = (props: { token: string; zu: () => void }) => (
  <div class="grid gap-4">
    <Input
      label={m.server_token_feld()}
      value={props.token}
      readonly
      class="font-mono"
      onFocus={(e) => e.currentTarget.select()}
    />
    <Input
      label={m.server_token_adresse()}
      value={`${location.origin}/api/v1/meldung`}
      readonly
      class="font-mono"
      onFocus={(e) => e.currentTarget.select()}
    />
    <div class="flex justify-end">
      <Button variant="primary" onClick={() => props.zu()}>
        {m.server_token_fertig()}
      </Button>
    </div>
  </div>
);

const Zeile = (props: { q: Quelle; darf: boolean; oeffnen: (o: Offen) => void }) => (
  <Reihe class="[&>td]:align-middle">
    <td class="font-medium">{props.q.name}</td>
    <td class="text-muted-foreground">
      {props.q.gemeldetAm === null
        ? m.server_noch_nicht()
        : zeitpunkt(props.q.gemeldetAm, zentrale().jetzt())}
    </td>
    <Show when={props.darf}>
      <td class="text-right whitespace-nowrap">
        <Button
          size="sm"
          variant="ghost"
          aria-label={m.server_erneuern_name({ name: props.q.name })}
          onClick={() => props.oeffnen({ art: "erneuern", quelle: props.q })}
        >
          <Icon icon={RotateCw} size={13} />
          {m.server_knopf_erneuern()}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label={m.dienst_entfernen_name({ name: props.q.name })}
          onClick={() => props.oeffnen({ art: "entfernen", quelle: props.q })}
        >
          <Icon icon={Trash2} size={13} />
          {m.dienst_knopf_entfernen()}
        </Button>
      </td>
    </Show>
  </Reihe>
);

export const Server = () => {
  const antwort = createMemo(() => zentrale().uebersicht());
  const darf = inhaberRecht();
  const [offen, setOffen] = createSignal<Offen>();
  const quellen = () => {
    const a = antwort();
    return a.ok ? a.daten.quellen : [];
  };
  const fehler = () => {
    const a = antwort();
    return a.ok ? "" : fehlerText(a);
  };
  const frage = () => {
    const o = offen();
    return o && o.art !== "token" ? o : undefined;
  };
  const token = () => {
    const o = offen();
    return o?.art === "token" ? o.token : undefined;
  };
  const zu = () => setOffen(undefined);
  return (
    <Karte class="overflow-hidden">
      <Loading fallback={<p class="p-5 text-muted-foreground">{m.liste_laedt()}</p>}>
        <KartenKopf
          titel={m.nav_server()}
          text={m.server_text()}
          aktion={
            <Show when={darf()}>
              <Button onClick={() => setOffen({ art: "neu" })}>
                <Icon icon={Plus} size={14} />
                {m.server_anlegen_titel()}
              </Button>
            </Show>
          }
        />
        <div class="border-t">
          <Show
            when={antwort().ok}
            fallback={
              <div class="p-5">
                <Fehler text={fehler()} />
              </div>
            }
          >
            <Tabelle
              name={m.nav_server()}
              rahmen={false}
              minBreite={480}
              leer={m.server_leer()}
              anzahl={quellen().length}
              spalten={[
                { name: m.einst_name() },
                { name: m.server_gemeldet() },
                ...(darf() ? [{ name: m.dienst_spalte_aktionen(), class: "text-right" }] : []),
              ]}
            >
              <For each={quellen()}>{(q) => <Zeile q={q} darf={darf()} oeffnen={setOffen} />}</For>
            </Tabelle>
          </Show>
        </div>
      </Loading>
      <Dialog
        open={offen() !== undefined}
        onClose={zu}
        title={titel(offen())}
        description={text(offen())}
      >
        <Show when={frage()} keyed>
          {(o) => (
            <Frage
              offen={o}
              zu={zu}
              fertig={(neues) => {
                setOffen(neues ? { art: "token", token: neues } : undefined);
                refresh(antwort);
              }}
            />
          )}
        </Show>
        <Show when={token()}>{(t) => <Token token={t()} zu={zu} />}</Show>
      </Dialog>
    </Karte>
  );
};
