import { describe, expect, it } from "vitest";
import { testDatenbank } from "../db/test-db.ts";
import { TEST_URL } from "../testhilfen/browser.ts";
import { CLIENT_HEADER, createAuth } from "./auth.ts";

const GEHEIMNIS = "0123456789abcdef0123456789abcdef";

const testAuth = () => {
  const { schreibDb } = testDatenbank();
  return createAuth({ schreibDb, url: TEST_URL, geheimnis: GEHEIMNIS });
};

describe("auth baseline (@speicherstadt/auth-baseline)", () => {
  it("attack: blocks /update-user and /change-email directly in Better Auth (404)", async () => {
    const auth = testAuth();
    for (const path of ["/update-user", "/change-email"]) {
      const res = await auth.handler(
        new Request(`${TEST_URL}/api/auth${path}`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: TEST_URL,
            [CLIENT_HEADER]: "198.51.100.1",
          },
          body: JSON.stringify({ name: "Angreifer", newEmail: "evil@example.test" }),
        }),
      );
      expect(res.status, path).toBe(404);
    }
  });

  it("attack: rate-limits by CLIENT_HEADER only and ignores spoofed X-Forwarded-For", async () => {
    const auth = testAuth();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await auth.handler(
        new Request(`${TEST_URL}/api/auth/sign-in/email`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: TEST_URL,
            [CLIENT_HEADER]: "198.51.100.42",
            "x-forwarded-for": `203.0.113.${i}`,
          },
          body: JSON.stringify({ email: "nobody@example.test", password: "wrong-password-123" }),
        }),
      );
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(statuses[5]).toBe(429);
  });

  it("attack: rate-limits two-factor verification to 5 attempts per minute", async () => {
    const auth = testAuth();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await auth.handler(
        new Request(`${TEST_URL}/api/auth/two-factor/verify-backup-code`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: TEST_URL,
            [CLIENT_HEADER]: "198.51.100.99",
          },
          body: JSON.stringify({ code: "000000" }),
        }),
      );
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 5)).not.toContain(429);
    expect(statuses[5]).toBe(429);
  });
});
