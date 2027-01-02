import { type JSX, render } from "@solidjs/web";
import { setLocale } from "@steuerzentrale/ui";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  RouterProvider,
} from "@tanstack/solid-router";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LADEZUSTAND } from "./seite-laedt.tsx";

// A change to a page whose code is still on its way, as the router splits it off in the build

type Seite = { default: () => JSX.Element };
let dispose = () => {};
let kommt: (seite: Seite) => void;

beforeEach(() => {
  setLocale("de", { reload: false });
  vi.useFakeTimers();
});
afterEach(() => {
  dispose();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const vergeht = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  flush();
};

/** The app on its way from "Alte Seite", which loads its target only when `kommt` is called */
const unterwegs = async () => {
  const wurzel = createRootRoute({ component: () => <Outlet /> });
  const alt = createRoute({
    getParentRoute: () => wurzel,
    path: "/",
    component: () => <h1>Alte Seite</h1>,
  });
  const neu = createRoute({
    getParentRoute: () => wurzel,
    path: "/neu",
    component: lazyRouteComponent(
      () =>
        new Promise<Seite>((fertig) => {
          kommt = fertig;
        }),
    ),
  });
  const router = createRouter({
    routeTree: wurzel.addChildren([alt, neu]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
    ...LADEZUSTAND,
  });
  const root = document.createElement("div");
  document.body.append(root);
  dispose = render(() => <RouterProvider router={router as never} />, root);
  await vergeht(0);
  void router.navigate({ to: "/neu" as never });
  await vergeht(99);
  expect(root.textContent).toBe("Alte Seite");
  return root;
};

it("takes the page before away and gives way to the next as soon as it is there", async () => {
  const root = await unterwegs();
  await vergeht(1);
  expect(root.textContent).toBe("Lädt …");
  kommt({ default: () => <h1>Neue Seite</h1> });
  await vergeht(1);
  expect(root.textContent).toBe("Neue Seite");
});

it("stays away when the next page is there within 100 ms", async () => {
  const root = await unterwegs();
  kommt({ default: () => <h1>Neue Seite</h1> });
  await vergeht(0);
  expect(root.textContent).toBe("Neue Seite");
});
