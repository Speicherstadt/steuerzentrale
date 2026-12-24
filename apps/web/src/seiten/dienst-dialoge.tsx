import { Button, Dialog, Input, m } from "@steuerzentrale/ui";
import { createSignal, Show } from "solid-js";
import { type Dienst, type DienstAngaben, zentrale } from "../daten/zentrale.ts";
import { Fehler, felder } from "./anmeldung-teile.tsx";

/* The dialogs of a service entered by hand; a refusal of the Zentrale stays in the dialog */

const FEHLER: Record<string, () => string> = {
  ungueltig: m.dienst_fehler_ungueltig,
  kein_dienst: m.dienst_fehler_kein_dienst,
  keine_berechtigung: m.fehler_keine_berechtigung,
  netz: m.fehler_netz,
};

const fehlerText = (fehler: string) => (FEHLER[fehler] ?? m.fehler_unbekannt)();

type FormularProps = {
  dienst?: Dienst | undefined;
  onClose: () => void;
  gespeichert: () => void;
};

const Formular = (props: FormularProps) => {
  const [fehler, setFehler] = createSignal("");
  const [laeuft, setLaeuft] = createSignal(false);
  const absenden = async (event: SubmitEvent) => {
    const w = felder(event);
    const angaben: DienstAngaben = {
      name: w.name ?? "",
      adresse: w.adresse ?? "",
      pfad: w.pfad ?? "/",
    };
    setLaeuft(true);
    const antwort = props.dienst
      ? await zentrale().dienstAendern(props.dienst.id, angaben)
      : await zentrale().dienstAnlegen(angaben);
    setLaeuft(false);
    if (antwort.ok) props.gespeichert();
    else setFehler(fehlerText(antwort.fehler));
  };
  return (
    <form class="grid gap-4" onSubmit={absenden}>
      <Input
        label={m.dienst_feld_name()}
        name="name"
        required
        maxlength={200}
        autocomplete="off"
        value={props.dienst?.name ?? ""}
      />
      <Input
        label={m.dienst_feld_adresse()}
        name="adresse"
        required
        maxlength={300}
        inputmode="url"
        autocomplete="off"
        placeholder={m.dienst_adresse_platzhalter()}
        pattern="https://[^\/:?#@\s]+\/?"
        value={props.dienst?.adresse ?? ""}
        hint={m.dienst_adresse_hinweis()}
      />
      <Input
        label={m.dienst_feld_pfad()}
        name="pfad"
        maxlength={200}
        autocomplete="off"
        placeholder="/"
        pattern="/[^?#\s]*"
        value={props.dienst?.pfad ?? ""}
        hint={m.dienst_pfad_hinweis()}
      />
      <Fehler text={fehler()} />
      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button onClick={() => props.onClose()}>{m.knopf_abbrechen()}</Button>
        <Button type="submit" variant="primary" disabled={laeuft()}>
          {props.dienst ? m.knopf_speichern() : m.dienst_knopf_anlegen()}
        </Button>
      </div>
    </form>
  );
};

/** Adding a service, or changing one; the form mounts when the dialog opens */
export const DienstDialog = (props: FormularProps & { open: boolean }) => (
  <Dialog
    open={props.open}
    onClose={() => props.onClose()}
    title={props.dienst ? m.dienst_aendern_titel() : m.dienst_anlegen_titel()}
    description={m.dienst_anlegen_text()}
  >
    <Show when={props.open}>
      <Formular
        dienst={props.dienst}
        onClose={() => props.onClose()}
        gespeichert={() => props.gespeichert()}
      />
    </Show>
  </Dialog>
);

export const DienstEntfernen = (props: {
  dienst: Dienst | undefined;
  onClose: () => void;
  entfernt: () => void;
}) => {
  const [fehler, setFehler] = createSignal("");
  const entfernen = async () => {
    if (!props.dienst) return;
    const antwort = await zentrale().dienstEntfernen(props.dienst.id);
    if (antwort.ok) props.entfernt();
    else setFehler(fehlerText(antwort.fehler));
  };
  return (
    <Dialog
      open={props.dienst !== undefined}
      onClose={() => props.onClose()}
      title={m.dienst_entfernen_titel({ name: props.dienst?.name ?? "" })}
      description={m.dienst_entfernen_text()}
    >
      <div class="grid gap-4">
        <Fehler text={fehler()} />
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={() => props.onClose()}>{m.knopf_abbrechen()}</Button>
          <Button variant="destructive" onClick={entfernen}>
            {m.dienst_knopf_entfernen()}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
