import { m } from "@steuerzentrale/ui";
import { useLocation } from "@tanstack/solid-router";
import { ohneRahmen } from "../anmeldung/sitzung.ts";

/** In place of a page whose code is still on its way; outside the shell nothing else sets a margin */
const SeiteLaedt = () => {
  const ort = useLocation();
  return (
    <p class={["text-muted-foreground", { "p-4": ohneRahmen(ort().pathname) }]}>
      {m.liste_laedt()}
    </p>
  );
};

/**
 * For the router (main.tsx): the page before goes at once, so nobody reads or clicks what the menu
 * no longer names. Without a minimum, so a page that is there never waits for this one.
 */
export const LADEZUSTAND = {
  defaultPendingComponent: SeiteLaedt,
  defaultPendingMs: 100,
  defaultPendingMinMs: 0,
};
