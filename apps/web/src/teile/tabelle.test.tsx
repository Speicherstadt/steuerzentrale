import type { JSX } from "@solidjs/web";
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { Eintrag, EintragVerweis, Liste, Tabelle } from "./tabelle.tsx";

let dispose = () => {};
afterEach(() => {
  dispose();
  document.body.innerHTML = "";
});

const mount = (ui: () => JSX.Element) => {
  const root = document.createElement("div");
  document.body.append(root);
  dispose = render(ui, root);
  flush();
  return root;
};

const eintrag = (name: string) => (
  <Eintrag
    name={
      <a href={`/${name}`} class={EintragVerweis}>
        {name}
      </a>
    }
    badge={<span>In Ordnung</span>}
    angaben={[
      { name: "Kunde", wert: "Praxis Weber" },
      { name: "Server", wert: "Server 1" },
    ]}
  />
);

const tabelle = (anzahl: number, liste?: () => JSX.Element) =>
  mount(() => (
    <Tabelle
      name="Apps"
      spalten={[{ name: "App" }]}
      minBreite={800}
      leer="Keine Apps."
      anzahl={anzahl}
      {...(liste ? { liste } : {})}
    >
      <tr>
        <td>Belegt</td>
      </tr>
    </Tabelle>
  ));

describe("Tabelle with a phone list", () => {
  it("hides the table below 768 px and shows the list there", () => {
    const root = tabelle(1, () => <Liste name="Apps">{eintrag("Belegt")}</Liste>);
    expect(root.querySelector("section")?.className).toContain("hidden md:block");
    expect(root.querySelector("div.md\\:hidden ul")?.getAttribute("aria-label")).toBe("Apps");
  });

  it("gives an entry one link, the badge and exactly two facts", () => {
    const root = tabelle(1, () => <Liste name="Apps">{eintrag("Belegt")}</Liste>);
    const li = root.querySelector("li");
    expect(li?.querySelectorAll("a")).toHaveLength(1);
    expect(li?.textContent).toContain("In Ordnung");
    expect([...(li?.querySelectorAll("dt") ?? [])].map((dt) => dt.textContent)).toEqual([
      "Kunde:",
      "Server:",
    ]);
    expect([...(li?.querySelectorAll("dd") ?? [])].map((dd) => dd.textContent)).toEqual([
      "Praxis Weber",
      "Server 1",
    ]);
  });

  it("shows the empty text instead of the list, like the table", () => {
    const root = tabelle(0, () => <Liste name="Apps">{eintrag("Belegt")}</Liste>);
    expect(root.querySelector("div.md\\:hidden ul")).toBeNull();
    expect(root.querySelector("div.md\\:hidden p")?.textContent).toBe("Keine Apps.");
  });

  it("stays as it was without a list: no second view, no hiding", () => {
    const root = tabelle(1);
    expect(root.querySelector("div.md\\:hidden")).toBeNull();
    expect(root.querySelector("section")?.className).not.toContain("hidden");
  });

  it("constrains the entry link width so unbroken long names wrap inside flex-col items-start", () => {
    const root = tabelle(1, () => <Liste name="Kunden">{eintrag("A".repeat(150))}</Liste>);
    const link = root.querySelector("li a");
    expect(link?.className).toContain("max-w-full");
    expect(link?.className).toContain("break-words");
  });
});
