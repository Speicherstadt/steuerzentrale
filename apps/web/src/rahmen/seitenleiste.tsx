import { Icon, m } from "@steuerzentrale/ui";
import { Radar } from "@steuerzentrale/ui/icons";
import { Link, useLocation } from "@tanstack/solid-router";
import { createMemo, For, Loading, Show } from "solid-js";
import { type Ich, type Rolle, zentrale } from "../daten/zentrale.ts";
import { BEREICHE, heimat } from "./navigation.ts";
import { VERSION } from "./version.ts";

/** The sidebar (DESIGN.md, "Bausteine"): the areas, the own account and the version of this build */

const ROLLEN: Record<Rolle, () => string> = {
  inhaber: () => m.rolle_inhaber(),
  mitglied: () => m.rolle_mitglied(),
};

export const rolleName = (rolle: Rolle): string => ROLLEN[rolle]();

const Marke = (props: { ich: Ich | null }) => (
  <div class="flex h-12 items-center gap-2 p-2">
    <span class="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
      <Icon icon={Radar} />
    </span>
    <span class="grid min-w-0 flex-1 leading-tight">
      <span class="truncate font-semibold">{m.app_name()}</span>
      <span class="truncate text-xs text-muted-foreground">
        <Loading fallback="">{m.nav_betreiber({ name: props.ich?.betreiber.name ?? "" })}</Loading>
      </span>
    </span>
  </div>
);

const Bereiche = () => {
  const ort = useLocation();
  return (
    <nav aria-label={m.nav_bereiche()} class="p-2">
      <ul class="flex flex-col gap-0.5">
        <For each={BEREICHE}>
          {(bereich) => (
            <li>
              <Link
                to={bereich.pfad}
                activeOptions={{ exact: bereich.pfad === "/" }}
                // a service's page marks the overview too
                aria-current={heimat(ort().pathname) === bereich ? "page" : undefined}
                class="flex h-8 items-center gap-2 overflow-hidden rounded-md px-2 hover:bg-accent aria-[current=page]:bg-accent aria-[current=page]:font-medium"
              >
                <Icon icon={bereich.icon} />
                <span class="truncate">{bereich.name()}</span>
              </Link>
            </li>
          )}
        </For>
      </ul>
    </nav>
  );
};

const initialen = (name: string) =>
  name
    .split(" ")
    .map((teil) => teil[0])
    .join("")
    .slice(0, 2);

const Konto = (props: { ich: Ich | null }) => (
  <Link
    to="/einstellungen"
    search={{ tab: "konten" }}
    class="flex h-12 items-center gap-2 rounded-md p-2 hover:bg-accent"
  >
    <span
      aria-hidden="true"
      class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-xs font-medium"
    >
      <Loading fallback="">{initialen(props.ich?.name ?? "")}</Loading>
    </span>
    <Loading fallback={<span class="flex-1" />}>
      <Show when={props.ich}>
        {(k) => (
          <span class="grid min-w-0 flex-1 leading-tight">
            <span class="truncate font-medium">{k().name}</span>
            <span class="truncate text-xs text-muted-foreground">
              {m.konto_rolle_faktor({
                rolle: rolleName(k().rolle),
                faktor: k().faktor === "passkey" ? m.faktor_passkey() : m.faktor_totp(),
              })}
            </span>
          </span>
        )}
      </Show>
    </Loading>
  </Link>
);

/** The sidebar's content, on the desktop beside the page and on a phone in the drawer */
export const Seitenleiste = () => {
  // the signed-in account; null when the Zentrale does not answer
  const ich = createMemo(() =>
    zentrale()
      .ich()
      .then((a): Ich | null => (a.ok ? a.daten : null)),
  );
  return (
    <div class="flex h-full min-h-0 flex-col">
      <div class="p-2">
        <Marke ich={ich()} />
      </div>
      <div class="min-h-0 flex-1 overflow-auto">
        <Bereiche />
      </div>
      <div class="p-2">
        <Konto ich={ich()} />
        <p class="px-2 pt-1 text-xs text-muted-foreground tabular-nums">
          {m.nav_version({ version: VERSION })}
        </p>
      </div>
    </div>
  );
};
