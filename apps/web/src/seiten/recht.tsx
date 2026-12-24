import type { JSX } from "@solidjs/web";
import { createMemo, Loading, Show } from "solid-js";
import { zentrale } from "../daten/zentrale.ts";

/** Whether the signed-in account is an owner, to read under a `<Loading>`; the Zentrale checks anyway */
export const inhaberRecht = (): (() => boolean) => {
  const ich = createMemo(() => zentrale().ich());
  return () => {
    const a = ich();
    return a.ok && a.daten.rolle === "inhaber";
  };
};

/** Shows its children only to an owner, who alone changes anything; `sonst` is what others see */
export const NurInhaber = (props: { children: JSX.Element; sonst?: JSX.Element }) => {
  const darf = inhaberRecht();
  return (
    <Loading fallback={null}>
      <Show when={darf()} fallback={props.sonst}>
        {props.children}
      </Show>
    </Loading>
  );
};
