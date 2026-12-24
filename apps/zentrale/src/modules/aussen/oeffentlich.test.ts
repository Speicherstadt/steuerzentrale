import { describe, expect, it } from "vitest";
import { istOeffentlicheAdresse } from "./oeffentlich.ts";

describe("istOeffentlicheAdresse", () => {
  it("allows public unicast addresses only", () => {
    for (const ja of ["203.0.113.7", "8.8.8.8", "2a01:4f8::1"])
      expect(istOeffentlicheAdresse(ja), ja).toBe(true);
    for (const nein of [
      "127.0.0.1",
      "10.1.2.3",
      "172.16.0.1",
      "192.168.0.1",
      "100.64.0.1",
      "169.254.169.254",
      "0.1.2.3",
      "0.0.0.0",
      "224.0.0.1",
      "::1",
      "fe80::1",
      "fc00::1",
      "fd00::1",
      "::ffff:127.0.0.1",
      "kein",
      "",
    ])
      expect(istOeffentlicheAdresse(nein), nein).toBe(false);
  });
});
