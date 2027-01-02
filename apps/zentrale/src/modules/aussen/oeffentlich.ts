import { isIPv4, isIPv6 } from "node:net";

const ipv4Oeffentlich = (ip: string): boolean => {
  const [a = 0, b = 0] = ip.split(".").map(Number);
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    a >= 224
  );
};

/** A global unicast address (2000::/3), not loopback, link-local, unique-local or multicast */
const ipv6Oeffentlich = (ip: string): boolean => {
  const erster = Number.parseInt(ip.split(":")[0] ?? "", 16);
  return erster >= 0x2000 && erster <= 0x3fff;
};

/**
 * A public unicast address: the one rule for every address that input from outside leads the
 * Zentrale to (the check from outside, webhooks, ntfy)
 */
export const istOeffentlicheAdresse = (ip: string): boolean =>
  isIPv6(ip) ? ipv6Oeffentlich(ip) : isIPv4(ip) && ipv4Oeffentlich(ip);
