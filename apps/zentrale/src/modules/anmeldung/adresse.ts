import { createClientIp } from "@speicherstadt/auth-security/client-ip";
import { inNetwork, parseIp, parseNetwork } from "@speicherstadt/auth-security/ip";

/**
 * The client's address, as the rate limits of the sign-in (src/auth/auth.ts) and the agent join
 * (src/routes/agent.ts) count it. The Zentrale runs behind the Pforte of its server (docs/plan.md,
 * "TLS und Zertifikate"): only a request from the loopback address carries the client's address, in
 * the X-Forwarded-For that Caddy sets, and only the single hop Caddy appended counts (maxProxies: 1).
 * From anywhere else the header is the client's own and counts for nothing, so a client cannot leave
 * its bucket by inventing one.
 */
const LOOPBACK_NETZE = [parseNetwork("127.0.0.0/8"), parseNetwork("::1/128")];

export const istLoopback = (adresse: string): boolean => {
  const ip = parseIp(adresse);
  return ip !== null && LOOPBACK_NETZE.some((netz) => inNetwork(ip, netz));
};

export const clientAdresse = createClientIp({
  trustedProxies: ["127.0.0.0/8", "::1/128"],
  maxProxies: 1,
});
