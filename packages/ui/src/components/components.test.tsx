import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { Button, IconButton } from "./button.tsx";
import { Input } from "./input.tsx";

let dispose = () => {};
afterEach(() => {
  dispose();
  document.body.innerHTML = "";
});
const mount = (view: () => unknown) => {
  const root = document.createElement("div");
  document.body.append(root);
  dispose = render(view as () => never, root);
  flush();
  return root;
};
const all = (root: ParentNode, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
];

describe("Button", () => {
  it("is a plain button of the chosen variant; an icon button names itself", () => {
    const root = mount(() => (
      <>
        <Button variant="primary">Speichern</Button>
        <IconButton label="Kopieren">·</IconButton>
      </>
    ));
    const [save, copy] = all(root, "button");
    expect(save?.getAttribute("type")).toBe("button");
    expect(save?.className).toContain("bg-primary");
    expect(copy?.getAttribute("aria-label")).toBe("Kopieren");
    expect(copy?.className).toContain("size-8");
  });
});

describe("Input", () => {
  it("labels the field and points to its hint", () => {
    const root = mount(() => <Input label="Benutzername" hint="So wie auf der Website" />);
    const input = root.querySelector("input") as HTMLInputElement;
    expect(root.querySelector(`label[for="${input.id}"]`)?.textContent).toBe("Benutzername");
    expect(document.getElementById(input.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "So wie auf der Website",
    );
  });
});
