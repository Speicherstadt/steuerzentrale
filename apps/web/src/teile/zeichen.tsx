import { Icon } from "@steuerzentrale/ui";
import type { IconNode } from "@steuerzentrale/ui/icons";

/**
 * A state badge (DESIGN.md, "Bausteine"): outlined, the icon in the state colour, the text grey, so
 * colour never carries the meaning alone
 */
export const Zustand = (props: { icon: IconNode; farbe: string; text: string }) => (
  <span class="inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
    <Icon icon={props.icon} size={14} class={`shrink-0 ${props.farbe}`} />
    <span class="min-w-0 break-words">{props.text}</span>
  </span>
);
