/**
 * `bun run lint`: checks the colour pairs of DESIGN.md ("Farben") in packages/ui/src/styles.css,
 * light and dark, against WCAG 2.2 (text 4.5:1, borders of controls 3:1), and fails when the two
 * dark blocks differ. Colours that only live in components (Tailwind classes with opacity) are not seen.
 */
import { readFileSync } from "node:fs";

export type Tokens = Record<string, string>;
export type Pair = { fg: string; bg: string; min: number };

const SURFACES = ["background", "muted", "accent", "sidebar"];
const STATES = ["ok", "warn", "destructive", "info"];
const text = (fg: string, bgs: string[]): Pair[] => bgs.map((bg) => ({ fg, bg, min: 4.5 }));

export const PAIRS: Pair[] = [
  ...text("foreground", [...SURFACES, ...STATES.map((s) => `${s}-surface`)]),
  ...text("muted-foreground", SURFACES),
  ...STATES.flatMap((s) => text(s, [`${s}-surface`, "background", "muted", "accent"])),
  ...text("primary-foreground", ["primary"]),
  ...text("destructive-foreground", ["destructive"]),
  ...["background", "muted", "accent"].map((bg) => ({ fg: "input", bg, min: 3 })),
];

const BLOCKS = {
  light: /^:root\s*\{([^}]*)\}/m,
  "dark (system)":
    /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/,
  "dark (chosen)": /:root\[data-theme="dark"\]\s*\{([^}]*)\}/,
};

const tokensOf = (css: string, name: string, pattern: RegExp): Tokens => {
  const body = pattern.exec(css)?.[1];
  if (body === undefined) throw new Error(`styles.css: block "${name}" not found`);
  return Object.fromEntries(
    [...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]),
  );
};

/** An override anywhere else (html, body, @layer, a repeated block) would win in the browser unseen */
const checkDeclarations = (css: string, token: string): void => {
  const n = (css.match(new RegExp(`(?<![\\w-])--${token}\\s*:`, "g")) ?? []).length;
  if (n !== 3)
    throw new Error(
      `styles.css: --${token} declared ${n} times (expected 3: light, dark system, dark chosen)`,
    );
  for (const m of css.matchAll(new RegExp(`--color-${token}\\s*:\\s*([^;]+);`, "g"))) {
    const mapped = (m[1] ?? "").trim();
    if (mapped !== `var(--${token})`)
      throw new Error(
        `styles.css: @theme --color-${token} is "${mapped}", expected var(--${token})`,
      );
  }
};

/** All declarations of the three theme blocks, by theme name: the tokens as `--name`, and color-scheme */
export const parseThemes = (source: string): Record<string, Tokens> => {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const themes = Object.fromEntries(
    Object.entries(BLOCKS).map(([name, pattern]) => [name, tokensOf(css, name, pattern)]),
  );
  for (const token of new Set(PAIRS.flatMap((p) => [p.fg, p.bg]))) checkDeclarations(css, token);
  return themes;
};

const channel = (hex: string, i: number): number => {
  const c = Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number =>
  0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);

/** WCAG contrast ratio of two #rrggbb colours */
export const ratio = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const HEX = /^#[0-9a-f]{6}$/i;

/** One line per failing pair, or per mismatch between the two dark blocks */
export const pruefe = (themes: Record<string, Tokens>, pairs = PAIRS): string[] => {
  const problems: string[] = [];
  for (const [theme, tokens] of Object.entries(themes)) {
    for (const { fg, bg, min } of pairs) {
      const [a = "", b = ""] = [tokens[`--${fg}`], tokens[`--${bg}`]];
      if (!HEX.test(a) || !HEX.test(b)) {
        problems.push(`${theme}: ${fg} on ${bg}: no #rrggbb value (${a}, ${b})`);
        continue;
      }
      const value = ratio(a, b);
      if (value < min)
        problems.push(`${theme}: ${fg} on ${bg}: ${value.toFixed(2)} (minimum ${min})`);
    }
  }
  const system = themes["dark (system)"] ?? {};
  const chosen = themes["dark (chosen)"] ?? {};
  for (const name of new Set([...Object.keys(system), ...Object.keys(chosen)]))
    if (system[name]?.toLowerCase() !== chosen[name]?.toLowerCase())
      problems.push(`dark blocks differ: ${name}: ${system[name]} vs ${chosen[name]}`);
  return problems;
};

if (import.meta.main) {
  try {
    const path = process.argv[2] ?? `${import.meta.dirname}/../packages/ui/src/styles.css`;
    const problems = pruefe(parseThemes(readFileSync(path, "utf8")));
    for (const problem of problems) console.error(problem);
    process.exit(problems.length > 0 ? 1 : 0);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
