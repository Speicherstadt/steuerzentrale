import type { JSX } from "@solidjs/web";
import { Link } from "@tanstack/solid-router";
import { Match, Switch } from "solid-js";
import type { ZielVerweis } from "../daten/zentrale.ts";

const linkClass = "hover:underline hover:underline-offset-4";

export const ZuDienst = (props: { id: string; class?: string; children: JSX.Element }) => (
  <Link to="/dienste/$id" params={{ id: props.id }} class={[linkClass, props.class]}>
    {props.children}
  </Link>
);

/** To the servers of the overview, where their own checks stand */
export const ZuServern = (props: { children: JSX.Element }) => (
  <Link to="/" hash="server" class={linkClass}>
    {props.children}
  </Link>
);

/** The target of an event, a finding or an audit entry: a link with its name, else as written */
export const ZielLink = (props: { ziel: string; verweis: ZielVerweis | null }) => (
  <Switch fallback={<span class="break-all">{props.ziel}</span>}>
    <Match when={props.verweis?.art === "dienst" && props.verweis}>
      {(v) => <ZuDienst id={v().id}>{v().name}</ZuDienst>}
    </Match>
    <Match when={props.verweis?.art === "quelle" && props.verweis}>
      {(v) => <ZuServern>{v().name}</ZuServern>}
    </Match>
  </Switch>
);
