/** Badges (DESIGN.md): "ändern" in the warning colour, counters grey, "geprüft" green */
import type { JSX } from "@solidjs/web";
import { cn } from "../lib/cn.ts";
import { variants } from "../lib/variants.ts";

const badgeClass = variants(
  "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-medium leading-4",
  {
    tone: {
      neutral: "bg-accent text-muted-foreground",
      warn: "bg-warn-surface text-warn",
      ok: "bg-accent text-ok",
      destructive: "bg-accent text-destructive",
    },
  },
  { tone: "neutral" },
);

export type BadgeProps = {
  tone?: "neutral" | "warn" | "ok" | "destructive";
  class?: string;
  children: JSX.Element;
};

export const Badge = (props: BadgeProps) => (
  <span class={cn(badgeClass({ tone: props.tone }), props.class)}>{props.children}</span>
);
