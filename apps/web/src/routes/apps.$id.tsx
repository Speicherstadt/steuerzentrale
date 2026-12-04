import { Icon, m, Tabs } from "@steuerzentrale/ui";
import { TriangleAlert } from "@steuerzentrale/ui/icons";
import { createFileRoute, useNavigate } from "@tanstack/solid-router";
import { createMemo, Loading, Match, refresh, Show, Switch } from "solid-js";
import type { Antwort } from "../anmeldung/api.ts";
import { type Einzelansicht, einzelansichtLaden } from "../daten/installationen-laden.ts";
import {
  ADRESSAKTIONEN,
  type Adressaktion,
  ablehnungsSatz,
  createAdressaktion,
} from "../seiten/aktion-adresse.ts";
import { Fehler, fehlerText } from "../seiten/anmeldung-teile.tsx";
import { AppKopf } from "../seiten/app-kopf.tsx";
import { AppMesswerte } from "../seiten/app-messwerte.tsx";
import {
  BackupsReiter,
  EinstellungenReiter,
  TechnikReiter,
  VerlaufReiter,
} from "../seiten/app-reiter.tsx";
import { AppUeberblick } from "../seiten/app-ueberblick.tsx";
import { Gescheitert } from "../seiten/installation-einrichtung.tsx";
import { Hinweisbox } from "../teile/karte.tsx";
import { NichtGefunden } from "../teile/nicht-gefunden.tsx";

/**
 * One app (BAULISTE.md Z-402; docs/plan.md, "Navigation (Oberfläche 2026-11)"): its head with its
 * state, address and actions, after a failed setup the way to remove it, and its tabs in the URL
 * (`?tab=`): Überblick, Messwerte, Backups, Einstellungen, Verlauf and Technik. Each part reads its
 * own source (Z-403 to Z-406, Z-503, Z-601 to Z-604, Z-704).
 */

const REITER = [
  "ueberblick",
  "messwerte",
  "backups",
  "einstellungen",
  "verlauf",
  "technik",
] as const;
type Reiter = (typeof REITER)[number];

const Detail = (props: { a: Einzelansicht; neu: () => void }) => {
  const suche = Route.useSearch();
  const params = Route.useParams();
  const navigate = useNavigate();
  const adresse = createAdressaktion({
    a: () => props.a,
    id: () => params().id,
    // the router keeps a value the validation drops: only a known action counts
    aktion: () => ADRESSAKTIONEN.find((x) => x === suche().aktion),
    // the action leaves the address at once, so Back and reloading do not open it again
    bereinigen: () => {
      const tab = suche().tab;
      void navigate({
        to: "/apps/$id",
        params: { id: params().id },
        search: tab ? { tab } : {},
        replace: true,
      });
    },
  });
  const neu = () => {
    adresse.vergessen();
    props.neu();
  };
  const waehlen = (tab: string) => {
    const neu = REITER.find((r) => r === tab);
    if (neu)
      void navigate({
        to: "/apps/$id",
        params: { id: props.a.id },
        search: { tab: neu },
        replace: true,
      });
  };
  const reiter = () => [
    {
      id: "ueberblick",
      label: m.app_ueberblick(),
      content: () => <AppUeberblick a={props.a} neu={neu} />,
    },
    { id: "messwerte", label: m.app_messwerte(), content: () => <AppMesswerte a={props.a} /> },
    { id: "backups", label: m.nav_backups(), content: () => <BackupsReiter a={props.a} /> },
    {
      id: "einstellungen",
      label: m.nav_einstellungen(),
      content: () => <EinstellungenReiter a={props.a} />,
    },
    { id: "verlauf", label: m.app_verlauf(), content: () => <VerlaufReiter a={props.a} /> },
    {
      id: "technik",
      label: m.app_technik(),
      content: () => <TechnikReiter a={props.a} />,
    },
  ];
  return (
    <div class="grid gap-6">
      <AppKopf a={props.a} neu={neu} start={adresse.start()} verbraucht={adresse.verbraucht} />
      <Show when={adresse.abgelehnt()}>
        {(x) => (
          <Hinweisbox
            ton="warn"
            icon={<Icon icon={TriangleAlert} />}
            titel={m.palette_nein_titel()}
          >
            <p role="status">{ablehnungsSatz(x(), props.a)}</p>
          </Hinweisbox>
        )}
      </Show>
      <Show when={props.a.zustand === "gescheitert"}>
        <Gescheitert a={props.a} entfernt={() => props.neu()} />
      </Show>
      <Tabs
        label={m.inst_reiter()}
        initial={suche().tab ?? "ueberblick"}
        onChange={waehlen}
        tabs={reiter()}
      />
    </div>
  );
};

const AppSeite = () => {
  const params = Route.useParams();
  const antwort = createMemo(
    (): Promise<Antwort<Einzelansicht>> => einzelansichtLaden(params().id),
  );
  const app = () => {
    const a = antwort();
    return a.ok ? a.daten : undefined;
  };
  const fehlt = () => {
    const a = antwort();
    return !a.ok && a.status === 404;
  };
  const fehler = () => {
    const a = antwort();
    return a.ok ? "" : fehlerText(a);
  };
  return (
    <Loading fallback={<p class="text-muted-foreground">{m.inst_laden_eine()}</p>}>
      <Switch fallback={<Fehler text={fehler()} />}>
        <Match when={app()}>
          {(a) => (
            // keyed by the app: another app builds the page anew, with no dialog or note of the one left;
            // the callback needs its parameter, Show takes it for a keyed one only then
            <Show when={a().id} keyed>
              {(_id) => <Detail a={a()} neu={() => refresh(antwort)} />}
            </Show>
          )}
        </Match>
        <Match when={fehlt()}>
          <NichtGefunden />
        </Match>
      </Switch>
    </Loading>
  );
};

export const Route = createFileRoute("/apps/$id")({
  validateSearch: (suche: Record<string, unknown>): { tab?: Reiter; aktion?: Adressaktion } => {
    const tab = REITER.find((r) => r === suche.tab);
    const aktion = ADRESSAKTIONEN.find((x) => x === suche.aktion);
    return { ...(tab && { tab }), ...(aktion && { aktion }) };
  },
  component: AppSeite,
});
