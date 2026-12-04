import { afterEach, describe, expect, it, vi } from "vitest";
import de from "../../../../messages/de.json";
import en from "../../../../messages/en.json";
import { istMac, kuerzelGedrueckt, paletteBinden, paletteOeffnen } from "./palette-steuerung.ts";

const taste = (init: KeyboardEventInit & { key: string }) => new KeyboardEvent("keydown", init);

describe("kuerzelGedrueckt", () => {
  it("is Ctrl+K off a Mac and only that", () => {
    expect(kuerzelGedrueckt(taste({ key: "k", ctrlKey: true }), false)).toBe(true);
    expect(kuerzelGedrueckt(taste({ key: "K", ctrlKey: true }), false)).toBe(true);
    expect(kuerzelGedrueckt(taste({ key: "k", ctrlKey: true, shiftKey: true }), false)).toBe(false);
    expect(kuerzelGedrueckt(taste({ key: "k", ctrlKey: true, altKey: true }), false)).toBe(false);
    expect(kuerzelGedrueckt(taste({ key: "k", metaKey: true }), false)).toBe(false);
    expect(kuerzelGedrueckt(taste({ key: "k" }), false)).toBe(false);
  });

  it("is Cmd+K on a Mac and not Ctrl+K, which deletes the line", () => {
    expect(kuerzelGedrueckt(taste({ key: "k", metaKey: true }), true)).toBe(true);
    expect(kuerzelGedrueckt(taste({ key: "k", ctrlKey: true }), true)).toBe(false);
  });

  it("does not throw on a keydown without a key (autofill, password managers)", () => {
    const ohneKey = { ctrlKey: true } as KeyboardEvent;
    expect(kuerzelGedrueckt(ohneKey, false)).toBe(false);
  });

  it("ignores a repeat, an input method and other keys", () => {
    expect(kuerzelGedrueckt(taste({ key: "k", ctrlKey: true, repeat: true }), false)).toBe(false);
    expect(kuerzelGedrueckt(taste({ key: "k", ctrlKey: true, isComposing: true }), false)).toBe(
      false,
    );
    expect(kuerzelGedrueckt(taste({ key: "j", ctrlKey: true }), false)).toBe(false);
  });
});

describe("istMac", () => {
  afterEach(() => vi.unstubAllGlobals());
  const mit = (navigator: object) => {
    vi.stubGlobal("navigator", navigator);
    return istMac();
  };

  it("knows a Mac by the name Chromium and the others give", () => {
    expect(mit({ userAgentData: { platform: "macOS" } })).toBe(true);
    expect(mit({ platform: "MacIntel" })).toBe(true);
    expect(mit({ platform: "iPhone" })).toBe(true);
  });

  it("is false elsewhere, and without any platform", () => {
    expect(mit({ userAgentData: { platform: "Windows" } })).toBe(false);
    expect(mit({ platform: "Linux x86_64" })).toBe(false);
    expect(mit({ userAgentData: { platform: "Android" }, platform: "Linux armv8l" })).toBe(false);
    expect(mit({ userAgentData: { platform: "" }, platform: "X11; Linux" })).toBe(false);
    // an empty userAgentData.platform falls back to navigator.platform
    expect(mit({ userAgentData: { platform: "" }, platform: "MacIntel" })).toBe(true);
    expect(mit({})).toBe(false);
  });
});

describe("paletteOeffnen", () => {
  it("calls what the palette registered until it takes it back", () => {
    let n = 0;
    const ab = paletteBinden(() => n++);
    paletteOeffnen();
    ab();
    paletteOeffnen();
    expect(n).toBe(1);
  });
});

describe("the hint on actions", () => {
  it("names both actions in German and in English, as they are called", () => {
    for (const [sprache, texte] of [
      ["de", de],
      ["en", en],
    ] as const) {
      const hilfe = texte.palette_hilfe.toLowerCase();
      expect(hilfe, sprache).toContain(texte.aktion_neustart.toLowerCase());
      expect(hilfe, sprache).toContain(texte.aktion_log_auszug.toLowerCase());
    }
  });
});
