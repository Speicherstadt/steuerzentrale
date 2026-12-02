import { BACKUP_FRIST_MS } from "@steuerzentrale/planung";
import { describe, expect, it } from "vitest";
import type { BackupZeile } from "../daten/backups.ts";
import { pruefIstGrund, urteil } from "./backup-teile.tsx";

const JETZT = 10 * BACKUP_FRIST_MS;
const lauf = (ok: boolean, zeitpunkt = JETZT) => ({
  id: "l",
  zeitpunkt,
  ok,
  grund: null,
  teile: [],
});
const pruef = (ok: boolean | null, laeuft = false) => ({
  letzter:
    ok === null ? null : { zeitpunkt: 1, ok, grund: null, kopie: "k", teile: [], dauerMs: 1 },
  laeuft,
});
// only the fields the rule reads
const zeile = (
  letzter: BackupZeile["letzter"],
  p: ReturnType<typeof pruef>,
  zugang: BackupZeile["zugang"] = "angelegt",
  letzterErfolg: number | null = letzter?.ok ? letzter.zeitpunkt : null,
) => ({ letzter, letzterErfolg, pruefRestore: p, zugang }) as BackupZeile;

describe("the state of a backup line, by the rule of the table", () => {
  it("is in order when the run is, its success is fresh and the test restore did not fail", () => {
    expect(urteil(zeile(lauf(true), pruef(true)), JETZT)).toBe("ok");
    expect(urteil(zeile(lauf(true), pruef(null)), JETZT)).toBe("ok");
  });

  it("warns when the last success is older than the limit, though the last run is ok", () => {
    expect(urteil(zeile(lauf(true, JETZT - BACKUP_FRIST_MS - 1), pruef(true)), JETZT)).toBe("warn");
  });

  it("keeps a success of exactly the limit in order (docs/plan.md Z-702: older than 26 h warns)", () => {
    expect(urteil(zeile(lauf(true, JETZT - BACKUP_FRIST_MS), pruef(true)), JETZT)).toBe("ok");
  });

  it("warns for a failed run, also while a test restore is under way", () => {
    expect(urteil(zeile(lauf(false), pruef(true, true)), JETZT)).toBe("warn");
  });

  it("warns for a failed test restore without any run, and names it as the reason", () => {
    const z = zeile(null, pruef(false));
    expect(urteil(z, JETZT)).toBe("warn");
    expect(pruefIstGrund(z, JETZT)).toBe(true);
  });

  it("does not count a test restore under way, and an access taken down is no warning", () => {
    expect(urteil(zeile(lauf(true), pruef(false, true)), JETZT)).toBe("ok");
    expect(urteil(zeile(lauf(true), pruef(true), "geloescht"), JETZT)).toBe("ok");
  });

  it("names the failed run, not the test restore, when both fail", () => {
    expect(pruefIstGrund(zeile(lauf(false), pruef(false)), JETZT)).toBe(false);
  });

  it("says nothing without a run", () => {
    expect(urteil(zeile(null, pruef(true)), JETZT)).toBeNull();
  });
});
