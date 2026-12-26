import { lookup } from "dns/promises";
import { isIP } from "net";

/** Loopback, private, link-local and other addresses no public site lives on. */
export function isPrivateAddress(address: string): boolean {
  const ip = address.toLowerCase().replace(/^\[|\]$/g, "");
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (mapped) return isPrivateAddress(mapped[1]);
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || b === 0)) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  if (isIP(ip) === 6) {
    // Anything outside global unicast (2000::/3), plus any mapped form we missed.
    return !/^[23]/.test(ip);
  }
  return false;
}

export function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    isPrivateAddress(host)
  );
}

/** True only when every address the host resolves to is on the public internet. */
export async function resolvesPublicly(hostname: string): Promise<boolean> {
  if (isLocalHostname(hostname)) return false;
  if (isIP(hostname.replace(/^\[|\]$/g, ""))) return true;
  const addresses = await lookup(hostname, { all: true });
  return (
    addresses.length > 0 &&
    addresses.every(({ address }) => !isPrivateAddress(address))
  );
}
