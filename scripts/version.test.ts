import { readFileSync } from "node:fs";
import { join } from "node:path";
import { VERSION } from "@steuerzentrale/planung";
import { describe, expect, it } from "vitest";

// The Zentrale reports the version of packages/planung; it must be the one of the release
describe("version", () => {
  it("equals the version in the root package.json", () => {
    const root = JSON.parse(readFileSync(join(import.meta.dirname, "../package.json"), "utf8"));
    expect(VERSION).toBe(root.version);
  });
});
