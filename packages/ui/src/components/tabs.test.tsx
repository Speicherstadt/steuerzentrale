import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { setLocale } from "../paraglide/runtime.js";
import { Tabs } from "./tabs.tsx";

let dispose = () => {};
afterEach(() => {
  dispose();
  document.body.innerHTML = "";
});
const mount = (view: () => unknown) => {
  setLocale("de", { reload: false });
  const root = document.createElement("div");
  document.body.append(root);
  dispose = render(view as () => never, root);
  flush();
  return root;
};
const key = (target: Element, name: string) => {
  target.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
  flush();
};
const all = (root: ParentNode, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
];

describe("Tabs", () => {
  it("shows one panel and moves with left, right, Home and End", () => {
    const changes: string[] = [];
    const root = mount(() => (
      <Tabs
        label="Eintrag"
        onChange={(id) => changes.push(id)}
        tabs={[
          { id: "fields", label: "Felder", content: () => <p>Felder</p> },
          { id: "access", label: "Zugriff", content: () => <p>Zugriff</p> },
          { id: "history", label: "Verlauf", content: () => <p>Verlauf</p> },
        ]}
      />
    ));
    const tabs = all(root, '[role="tab"]');
    const visible = () => all(root, '[role="tabpanel"]:not([hidden])').map((p) => p.textContent);
    expect(visible()).toEqual(["Felder"]);
    key(tabs[0] as Element, "ArrowRight");
    expect(visible()).toEqual(["Zugriff"]);
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs.map((tab) => tab.getAttribute("tabindex"))).toEqual(["-1", "0", "-1"]);
    key(tabs[1] as Element, "End");
    key(tabs[2] as Element, "ArrowRight");
    expect(visible()).toEqual(["Felder"]);
    key(tabs[0] as Element, "Enter");
    expect(changes).toEqual(["access", "history", "fields"]);
  });
  it("opens on the initial tab and starts over when the parent gives another", () => {
    const [initial, setInitial] = createSignal("access");
    const root = mount(() => (
      <Tabs
        label="Eintrag"
        initial={initial()}
        tabs={[
          { id: "fields", label: "Felder", content: () => <p>Felder</p> },
          { id: "access", label: "Zugriff", content: () => <p>Zugriff</p> },
        ]}
      />
    ));
    const visible = () => all(root, '[role="tabpanel"]:not([hidden])').map((p) => p.textContent);
    expect(visible()).toEqual(["Zugriff"]);
    key(all(root, '[role="tab"]')[1] as Element, "Home");
    expect(visible()).toEqual(["Felder"]);
    setInitial("fields");
    flush();
    setInitial("access");
    flush();
    expect(visible()).toEqual(["Zugriff"]);
  });
  it("keeps the chosen tab when only the tabs' labels change", () => {
    const [count, setCount] = createSignal(1);
    const root = mount(() => (
      <Tabs
        label="Eintrag"
        tabs={[
          { id: "fields", label: "Felder", content: () => <p>Felder</p> },
          { id: "history", label: `Verlauf (${count()})`, content: () => <p>Verlauf</p> },
        ]}
      />
    ));
    const visible = () => all(root, '[role="tabpanel"]:not([hidden])').map((p) => p.textContent);
    key(all(root, '[role="tab"]')[0] as Element, "End");
    expect(visible()).toEqual(["Verlauf"]);
    setCount(2);
    flush();
    expect(all(root, '[role="tab"]')[1]?.textContent).toBe("Verlauf (2)");
    expect(visible()).toEqual(["Verlauf"]);
  });
  it("shows beside the tab list what belongs to the tab shown", () => {
    const root = mount(() => (
      <Tabs
        label="Eintrag"
        aside={(id) => <span data-aside>{`zu ${id}`}</span>}
        tabs={[
          { id: "fields", label: "Felder", content: () => <p>Felder</p> },
          { id: "history", label: "Verlauf", content: () => <p>Verlauf</p> },
        ]}
      />
    ));
    const aside = () => root.querySelector("[data-aside]")?.textContent;
    expect(aside()).toBe("zu fields");
    key(all(root, '[role="tab"]')[0] as Element, "End");
    flush();
    expect(aside()).toBe("zu history");
  });
});

describe("Tabs beforeChange", () => {
  it("asks beforeChange first: a refusal keeps the tab until proceed is called", () => {
    const changes: string[] = [];
    let held: (() => void) | undefined;
    const asked: string[] = [];
    const root = mount(() => (
      <Tabs
        label="Eintrag"
        onChange={(id) => changes.push(id)}
        beforeChange={(id, proceed) => {
          asked.push(id);
          held = proceed;
          return false;
        }}
        tabs={[
          { id: "fields", label: "Felder", content: () => <p>Felder</p> },
          { id: "access", label: "Zugriff", content: () => <p>Zugriff</p> },
        ]}
      />
    ));
    const tabs = all(root, '[role="tab"]');
    const visible = () => all(root, '[role="tabpanel"]:not([hidden])').map((p) => p.textContent);
    tabs[0]?.click();
    expect(asked).toEqual([]);
    tabs[1]?.click();
    flush();
    expect(visible()).toEqual(["Felder"]);
    expect(changes).toEqual(["fields"]); // the chosen tab's own click, not asked
    key(tabs[0] as Element, "ArrowRight");
    expect(asked).toEqual(["access", "access"]);
    held?.();
    flush();
    expect(visible()).toEqual(["Zugriff"]);
    expect(document.activeElement).toBe(tabs[1]);
    expect(changes).toEqual(["fields", "access"]);
  });
});
