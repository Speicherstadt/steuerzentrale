import { describe, expect, it } from "vitest";
import { clientAdresse, istLoopback } from "./adresse.ts";

const kopf = (xff?: string | null) =>
  xff == null ? new Headers() : new Headers({ "x-forwarded-for": xff });

describe("clientAdresse", () => {
  it("takes the socket address of a client that connects directly", () => {
    expect(clientAdresse(kopf(), "203.0.113.7")).toBe("203.0.113.7");
  });

  it("attack: ignores an X-Forwarded-For a client sends itself", () => {
    expect(clientAdresse(kopf("198.51.100.1"), "203.0.113.7")).toBe("203.0.113.7");
  });

  it("believes the reverse proxy on the loopback address, with the entry Caddy added last", () => {
    expect(clientAdresse(kopf("198.51.100.1"), "127.0.0.1")).toBe("198.51.100.1");
    expect(clientAdresse(kopf("10.0.0.1, 198.51.100.2"), "::1")).toBe("198.51.100.2");
    expect(clientAdresse(kopf("2001:db8::1"), "::ffff:127.0.0.1")).toBe("2001:db8::1");
  });

  it("attack: stops after one proxy hop even if a client prepends a loopback address", () => {
    expect(clientAdresse(kopf("198.51.100.9, 127.0.0.2"), "127.0.0.1")).toBe("127.0.0.2");
  });

  it("attack: canonicalizes IPv4-mapped IPv6 and non-canonical IPv6 to one bucket", () => {
    expect(clientAdresse(kopf(), "::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(clientAdresse(kopf("2001:0db8:0000:0000::0001"), "127.0.0.1")).toBe("2001:db8::1");
  });

  it("attack: rejects an unparseable X-Forwarded-For entry from loopback", () => {
    expect(clientAdresse(kopf("not-an-ip"), "127.0.0.1")).toBeNull();
  });

  it("keeps the loopback address when the reverse proxy sent no header", () => {
    expect(clientAdresse(kopf(null), "127.0.0.1")).toBe("127.0.0.1");
    expect(clientAdresse(kopf(" , "), "127.0.0.1")).toBe("127.0.0.1");
  });

  it("has no address when the socket gives none", () => {
    expect(clientAdresse(kopf("198.51.100.1"), undefined)).toBeNull();
  });
});

describe("istLoopback", () => {
  it("recognizes IPv4, IPv6 and IPv4-mapped loopback addresses", () => {
    expect(istLoopback("127.0.0.1")).toBe(true);
    expect(istLoopback("127.0.0.2")).toBe(true);
    expect(istLoopback("::1")).toBe(true);
    expect(istLoopback("0:0:0:0:0:0:0:1")).toBe(true);
    expect(istLoopback("::ffff:127.0.0.1")).toBe(true);
  });

  it("attack: rejects non-loopback and malformed addresses", () => {
    expect(istLoopback("127.999.0.1")).toBe(false);
    expect(istLoopback("198.51.100.1")).toBe(false);
    expect(istLoopback("")).toBe(false);
  });
});
