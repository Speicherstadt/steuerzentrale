import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

/** The script of the step `filter` in ci.yml itself, so the test does not run against a copy */
const filterScript = (): string => {
  const workflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
  const block = workflow.slice(workflow.indexOf("- id: filter")).split(/^ {8}run: \|\n/m)[1] ?? "";
  return block.split(/\n(?=\n {2}\S)/)[0] ?? "";
};

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

const env = {
  ...process.env,
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.invalid",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.invalid",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
};

/** The outputs of the filter for a pull request that changes these files */
const outputsFor = (...files: string[]): Record<string, string> => {
  const cwd = mkdtempSync(join(tmpdir(), "docs-filter-"));
  folders.push(cwd);
  const git = (...args: string[]) => execFileSync("git", args, { cwd, env, stdio: "pipe" });
  git("init", "-q");
  git("commit", "-q", "--allow-empty", "-m", "base");
  for (const file of files) {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), "new\n");
  }
  git("add", "-A");
  git("commit", "-q", "-m", "change");
  const output = join(cwd, ".git", "github-output");
  execFileSync("bash", ["-c", filterScript()], {
    cwd,
    env: { ...env, GITHUB_EVENT_NAME: "pull_request", GITHUB_OUTPUT: output },
    stdio: "pipe",
  });
  return Object.fromEntries(
    readFileSync(output, "utf8")
      .trim()
      .split("\n")
      .map((line) => line.split("=") as [string, string]),
  );
};

describe("the filter of the job changes in ci.yml", () => {
  it("skips every part for the docs and their website, which docs.yml builds", () => {
    expect(outputsFor("docs/index.md", "website/astro.config.ts", "website/bun.lock")).toEqual({
      code: "false",
      e2e: "false",
      image: "false",
    });
  });

  it("runs for code beside the website and for names that only look like it", () => {
    expect(outputsFor("website/astro.config.ts", "apps/web/src/a.ts").code).toBe("true");
    expect(outputsFor("apps/web/src/website/a.ts").code).toBe("true");
    expect(outputsFor("website-old/a.ts").code).toBe("true");
  });
});
