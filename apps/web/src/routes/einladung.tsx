import { Button, m } from "@steuerzentrale/ui";
import { createFileRoute, useNavigate } from "@tanstack/solid-router";
import { createSignal, onSettled, Show } from "solid-js";
import type {
  AnnehmenEingabe,
  AnsehenEingabe,
  EinladungAnsicht,
} from "../../../zentrale/src/routes/einladungen.ts";
import { api } from "../anmeldung/api.ts";
import {
  Fehler,
  fehlerText,
  felder,
  KartenSeite,
  ROLLEN_TEXT,
} from "../seiten/anmeldung-teile.tsx";
import { KontoFelder, kontoEingabe } from "../seiten/konto-felder.tsx";

/**
 * Accepting an invitation (docs/anmeldung.md): the token stands after the `#` of the link, so it
 * reaches no server log; the page sends it in the body. Then on to the second factor.
 */
const EinladungSeite = () => {
  const navigate = useNavigate();
  const [einladung, setEinladung] = createSignal<EinladungAnsicht>();
  const [fehler, setFehler] = createSignal("");
  const token = () => location.hash.slice(1);
  onSettled(() => {
    const eingabe: AnsehenEingabe = { token: token() };
    void api<EinladungAnsicht>("/api/v1/einladung/ansehen", { body: eingabe }).then((antwort) =>
      antwort.ok ? setEinladung(antwort.daten) : setFehler(fehlerText(antwort)),
    );
  });
  const annehmen = async (event: SubmitEvent) => {
    const eingabe: AnnehmenEingabe = { ...kontoEingabe(felder(event)), token: token() };
    const antwort = await api("/api/v1/einladung/annehmen", { body: eingabe });
    if (!antwort.ok) return setFehler(fehlerText(antwort));
    await navigate({ to: "/einrichtung" });
  };
  return (
    <KartenSeite titel={m.einl_titel()}>
      <Show
        when={einladung()}
        fallback={
          <Show when={!fehler()}>
            <p class="text-muted-foreground">{m.einl_pruefen()}</p>
          </Show>
        }
      >
        {(e) => (
          <form class="grid gap-4" onSubmit={annehmen}>
            <p>
              {m.einl_text({
                betreiber: e().betreiber,
                rolle: (ROLLEN_TEXT[e().rolle] ?? (() => e().rolle))(),
              })}
            </p>
            <KontoFelder />
            <Button type="submit" variant="primary">
              {m.einl_knopf()}
            </Button>
          </form>
        )}
      </Show>
      <Fehler text={fehler()} />
    </KartenSeite>
  );
};

export const Route = createFileRoute("/einladung")({ component: EinladungSeite });
