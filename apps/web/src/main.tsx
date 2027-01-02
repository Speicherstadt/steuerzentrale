import "@steuerzentrale/ui/styles.css";
import { render } from "@solidjs/web";
import { getLocale } from "@steuerzentrale/ui";
import { createHashHistory, createRouter, RouterProvider } from "@tanstack/solid-router";
import { sitzungsZustand, waechterEinsetzen } from "./anmeldung/sitzung.ts";
import { benachrichtigungsQuelleEinsetzen } from "./daten/benachrichtigungen.ts";
import { zentraleEinsetzen } from "./daten/zentrale.ts";
import { demoBenachrichtigungen } from "./demo/benachrichtigungen.ts";
import { demoZentrale } from "./demo/zentrale.ts";
import { LADEZUSTAND } from "./rahmen/seite-laedt.tsx";
import { aktuellesThema, wendeThemaAn } from "./rahmen/theme.ts";
import { routeTree } from "./routeTree.gen.ts";

// The shell needs a signed-in account with its second factor, and what it shows comes from the
// Zentrale. Only the demo (`bun run dev:demo`, `build:demo`) sets VITE_OHNE_ANMELDUNG: its fixtures
// stand in for a Zentrale. A constant at build time, so no other build carries them.
if (import.meta.env.VITE_OHNE_ANMELDUNG === "1") {
  zentraleEinsetzen(demoZentrale());
  benachrichtigungsQuelleEinsetzen(demoBenachrichtigungen());
} else waechterEinsetzen(sitzungsZustand);

// The demo on the docs site (`bun run build:demo`) is static files under /demo/ on GitHub Pages, which
// has no fallback to index.html for /demo/protokoll: there the routes live in the hash
const router = createRouter({
  routeTree,
  scrollRestoration: true,
  ...LADEZUSTAND,
  ...(import.meta.env.VITE_DEMO_SEITE === "1" ? { history: createHashHistory() } : {}),
});

declare module "@tanstack/solid-router" {
  interface Register {
    router: typeof router;
  }
}

// Before the first render, so a dark theme never flashes light
wendeThemaAn(document.documentElement, aktuellesThema());

const root = document.getElementById("root");
if (root) {
  document.documentElement.lang = getLocale();
  render(() => <RouterProvider router={router} />, root);
}
