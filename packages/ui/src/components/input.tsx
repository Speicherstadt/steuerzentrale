/** Text fields with a visible label (DESIGN.md) */

import type { JSX } from "@solidjs/web";
import { createUniqueId, omit, Show } from "solid-js";

const fieldClass =
  "h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm placeholder:text-muted-foreground disabled:opacity-50";

export type InputProps = JSX.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string | undefined;
};

export const Input = (props: InputProps) => {
  const id = createUniqueId();
  return (
    <div class="grid content-start gap-1.5">
      <label for={id} class="text-xs font-medium">
        {props.label}
      </label>
      <input
        id={id}
        {...omit(props, "label", "hint", "class")}
        aria-describedby={props.hint ? `${id}-hint` : undefined}
        class={[fieldClass, props.class]}
      />
      <Show when={props.hint}>
        <p id={`${id}-hint`} class="text-xs text-muted-foreground">
          {props.hint}
        </p>
      </Show>
    </div>
  );
};
