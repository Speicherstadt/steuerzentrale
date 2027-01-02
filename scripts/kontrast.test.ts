import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PAIRS, parseThemes, pruefe, ratio } from "./kontrast.ts";

const css = readFileSync(`${import.meta.dirname}/../packages/ui/src/styles.css`, "utf8");

describe("ratio", () => {
  it("gives 21 for black on white and 1 for equal colours", () => {
    expect(ratio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(ratio("#15803d", "#15803d")).toBe(1);
  });

  it("gives 4.79 for ok on its surface in light (computed apart from the script)", () => {
    expect(ratio("#15803d", "#f0fdf4")).toBeCloseTo(4.79, 2);
  });
});

describe("pruefe", () => {
  it("passes the real styles.css", () => {
    expect(pruefe(parseThemes(css))).toEqual([]);
  });

  it("names theme, pair and value of a pair below its minimum", () => {
    const bad = css.replace("--muted-foreground: #52525b", "--muted-foreground: #a1a1aa");
    const problems = pruefe(parseThemes(bad));
    expect(problems).toContain("light: muted-foreground on background: 2.56 (minimum 4.5)");
  });

  it("fails when the two dark blocks differ", () => {
    const bad = css.replace(/(data-theme="dark"\] \{[^}]*--sidebar: )#0f0f11/, "$1#101012");
    expect(pruefe(parseThemes(bad))).toEqual(["dark blocks differ: --sidebar: #0f0f11 vs #101012"]);
  });

  it("fails when only the color-scheme of the dark blocks differs", () => {
    const bad = css.replace(/(data-theme="dark"\] \{[^}]*color-scheme: )dark/, "$1light");
    expect(pruefe(parseThemes(bad))).toEqual(["dark blocks differ: color-scheme: dark vs light"]);
  });

  it("fails when an error text drops below its minimum on a hovered table row", () => {
    const bad = css.replace("--muted: #fafafa", "--muted: #d4d4d8");
    expect(pruefe(parseThemes(bad))).toContain("light: destructive on muted: 4.38 (minimum 4.5)");
  });

  it("fails on a value that is not #rrggbb", () => {
    const bad = css.replace("--muted-foreground: #52525b", "--muted-foreground: #555");
    expect(pruefe(parseThemes(bad)).join("\n")).toContain("no #rrggbb value");
  });

  it("ignores commented-out declarations after the real one", () => {
    const bad = css.replace(
      "--muted-foreground: #52525b;",
      "--muted-foreground: #a1a1aa; /* --muted-foreground: #52525b; */",
    );
    expect(pruefe(parseThemes(bad))).toContain(
      "light: muted-foreground on background: 2.56 (minimum 4.5)",
    );
  });

  it("fails on a second top-level :root block", () => {
    expect(() => parseThemes(`${css}\n:root { --muted-foreground: #a1a1aa; }`)).toThrow(
      "--muted-foreground declared 4 times",
    );
  });

  it("fails on an override outside the three blocks", () => {
    expect(() => parseThemes(`${css}\nhtml { --muted-foreground: #a1a1aa; }`)).toThrow("4 times");
    expect(() =>
      parseThemes(`${css}\n:root[data-theme="dark"] { --muted-foreground: #a1a1aa; }`),
    ).toThrow("4 times");
    expect(() =>
      parseThemes(`${css}\n@layer base {\n  :root { --muted-foreground: #a1a1aa; }\n}`),
    ).toThrow("4 times");
  });

  it("fails when @theme maps a token to a literal instead of var(...)", () => {
    const bad = css.replace(
      "--color-muted-foreground: var(--muted-foreground);",
      "--color-muted-foreground: #a1a1aa;",
    );
    expect(() => parseThemes(bad)).toThrow("expected var(--muted-foreground)");
  });

  it("checks every --color-* declaration, not only the first", () => {
    const bad = `${css}\n@theme inline {\n  --color-muted-foreground: #a1a1aa;\n}`;
    expect(() => parseThemes(bad)).toThrow("expected var(--muted-foreground)");
  });

  it("does not count ---token as a declaration of --token", () => {
    expect(() => parseThemes(`${css}\n.x { ---muted-foreground: #a1a1aa; }`)).not.toThrow();
  });

  it("compares the dark blocks case-insensitively", () => {
    const upper = css.replace(/(data-theme="dark"\] \{[^}]*--sidebar: )#0f0f11/, "$1#0F0F11");
    expect(pruefe(parseThemes(upper))).toEqual([]);
    const bad = css.replace(/(data-theme="dark"\] \{[^}]*--sidebar: )#0f0f11/, "$1#0F0F12");
    expect(pruefe(parseThemes(bad))).toEqual(["dark blocks differ: --sidebar: #0f0f11 vs #0F0F12"]);
  });

  it("checks every state colour on muted and accent (hovered rows and buttons) and the input border", () => {
    for (const fg of ["ok", "warn", "destructive", "info"])
      for (const bg of ["muted", "accent"]) expect(PAIRS).toContainEqual({ fg, bg, min: 4.5 });
    for (const bg of ["background", "muted", "accent"])
      expect(PAIRS).toContainEqual({ fg: "input", bg, min: 3 });
  });

  it("fails when a block is missing", () => {
    expect(() => parseThemes(":root { --a: #000000; }")).toThrow("not found");
  });
});
