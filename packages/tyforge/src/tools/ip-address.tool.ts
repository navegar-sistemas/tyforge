// RFC 1918, link-local, loopback, CGNAT, and cloud metadata ranges
const PRIVATE_IPV4_PATTERNS = [
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^169\.254\./,
  /^127\./,
  /^0\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
];

const IPV4_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;
const IPV6_GROUP_REGEX = /^[0-9a-f]{1,4}$/i;
const IPV6_GROUP_COUNT = 8;

/**
 * Classifies IP literals without resolving names. Has no Node.js
 * dependency, so it also runs in browsers and React Native.
 */
export class ToolIpAddress {
  static isPrivate(ip: string): boolean {
    if (IPV4_REGEX.test(ip)) {
      return PRIVATE_IPV4_PATTERNS.some((pattern) => pattern.test(ip));
    }
    const groups = ToolIpAddress.parseIpv6(ip);
    if (!groups) return false;

    const [first, second] = groups;
    // Unique local (fc00::/7) and link-local (fe80::/10)
    if ((first & 0xfe00) === 0xfc00) return true;
    if ((first & 0xffc0) === 0xfe80) return true;

    // IPv4-mapped (::ffff:0:0/96) and IPv4-compatible (::/96), which also
    // covers :: and ::1 because they embed 0.0.0.0/8
    const isEmbedded =
      groups.slice(0, 5).every((group) => group === 0) &&
      (groups[5] === 0 || groups[5] === 0xffff);
    // NAT64 well-known prefix (64:ff9b::/96)
    const isNat64 =
      first === 0x64 &&
      second === 0xff9b &&
      groups.slice(2, 6).every((group) => group === 0);
    if (!isEmbedded && !isNat64) return false;

    return ToolIpAddress.isPrivate(ToolIpAddress.toIpv4(groups[6], groups[7]));
  }

  private static toIpv4(high: number, low: number): string {
    return [high >> 8, high & 0xff, low >> 8, low & 0xff].join(".");
  }

  private static parseIpv6(ip: string): number[] | null {
    const [address] = ip.split("%");
    const halves = address.split("::");
    if (!address.includes(":") || halves.length > 2) return null;

    const head = ToolIpAddress.parseGroups(halves[0]);
    if (!head) return null;
    if (halves.length === 1) {
      return head.length === IPV6_GROUP_COUNT ? head : null;
    }

    const tail = ToolIpAddress.parseGroups(halves[1]);
    if (!tail) return null;
    const missing = IPV6_GROUP_COUNT - head.length - tail.length;
    if (missing < 1) return null;
    return [...head, ...new Array<number>(missing).fill(0), ...tail];
  }

  private static parseGroups(part: string): number[] | null {
    if (part === "") return [];
    const groups: number[] = [];
    for (const segment of part.split(":")) {
      if (IPV4_REGEX.test(segment)) {
        const [a, b, c, d] = segment.split(".").map(Number);
        groups.push((a << 8) | b, (c << 8) | d);
      } else if (IPV6_GROUP_REGEX.test(segment)) {
        groups.push(Number.parseInt(segment, 16));
      } else {
        return null;
      }
    }
    return groups;
  }
}
