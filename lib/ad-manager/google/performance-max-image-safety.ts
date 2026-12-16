import { isIP } from "node:net";

export interface ImageUrlSafetyResult {
  valid: boolean;
  normalizedUrl?: string;
  code?: string;
  message?: string;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
]);

function isBlockedIpv4(host: string): boolean {
  const parts = host.split(".");

  if (
    parts.length !== 4 ||
    !parts.every((part) => /^\d{1,3}$/.test(part))
  ) {
    return false;
  }

  const octets = parts.map(Number);

  if (octets.some((octet) => octet < 0 || octet > 255)) {
    return true;
  }

  const [a, b] = octets;

  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 168)) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0)
  );
}

export function isBlockedPerformanceMaxIpv6(
  host: string,
  isBlockedIpv4Address: (address: string) => boolean = isBlockedIpv4,
): boolean {
  const normalized = host.toLowerCase();

  if (isIP(normalized) !== 6) {
    return true;
  }

  // Convert an embedded dotted IPv4 tail into two IPv6 groups.
  let expandedHost = normalized;

  if (normalized.includes(".")) {
    const lastColon = normalized.lastIndexOf(":");
    const ipv4Address = normalized.slice(lastColon + 1);
    const ipv4Parts = ipv4Address.split(".").map(Number);

    if (
      lastColon < 0 ||
      ipv4Parts.length !== 4 ||
      ipv4Parts.some(
        (part) => !Number.isInteger(part) || part < 0 || part > 255,
      )
    ) {
      return true;
    }

    const high = (ipv4Parts[0] << 8) | ipv4Parts[1];
    const low = (ipv4Parts[2] << 8) | ipv4Parts[3];

    expandedHost =
      `${normalized.slice(0, lastColon + 1)}` +
      `${high.toString(16)}:${low.toString(16)}`;
  }

  const halves = expandedHost.split("::");

  if (halves.length > 2) {
    return true;
  }

  const leftGroups = halves[0]
    ? halves[0].split(":")
    : [];
  const rightGroups =
    halves.length === 2 && halves[1]
      ? halves[1].split(":")
      : [];

  const missingGroups = 8 - leftGroups.length - rightGroups.length;

  if (
    (halves.length === 1 && missingGroups !== 0) ||
    (halves.length === 2 && missingGroups < 1)
  ) {
    return true;
  }

  const groups = [
    ...leftGroups,
    ...Array(missingGroups).fill("0"),
    ...rightGroups,
  ].map((group) => {
    if (!/^[0-9a-f]{1,4}$/.test(group)) {
      return Number.NaN;
    }

    return Number.parseInt(group, 16);
  });

  if (
    groups.length !== 8 ||
    groups.some((group) => !Number.isInteger(group))
  ) {
    return true;
  }

  // IPv4-mapped IPv6: ::ffff:0:0/96.
  // Delegate the embedded IPv4 check to the caller so the URL
  // validator and downloader retain their existing IPv4 policies.
  const isIpv4Mapped =
    groups.slice(0, 5).every((group) => group === 0) &&
    groups[5] === 0xffff;

  if (isIpv4Mapped) {
    const high = groups[6];
    const low = groups[7];

    const mappedIpv4 = [
      high >> 8,
      high & 255,
      low >> 8,
      low & 255,
    ].join(".");

    return isBlockedIpv4Address(mappedIpv4);
  }

  // Only global-unicast IPv6 addresses in 2000::/3 are eligible.
  const isGlobalUnicast = groups[0] >= 0x2000 && groups[0] <= 0x3fff;

  if (!isGlobalUnicast) {
    return true;
  }

  // Conservatively block IETF special-purpose assignments.
  // This intentionally includes more-specific exceptions in 2001::/23.
  if (
    (groups[0] === 0x2001 && groups[1] <= 0x01ff) ||
    (groups[0] === 0x2001 && groups[1] === 0x0db8) ||
    groups[0] === 0x2002 ||
    (groups[0] === 0x3fff && groups[1] <= 0x0fff)
  ) {
    return true;
  }

  return false;
}

function blockedHostResult(): ImageUrlSafetyResult {
  return {
    valid: false,
    code: "IMAGE_URL_HOST_BLOCKED",
    message: "This image URL host is not allowed.",
  };
}

export function validateImageUrlSafety(
  value: string,
): ImageUrlSafetyResult {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return {
      valid: false,
      code: "IMAGE_URL_INVALID",
      message: "The image URL is invalid.",
    };
  }

  if (url.protocol !== "https:") {
    return {
      valid: false,
      code: "IMAGE_URL_HTTPS_REQUIRED",
      message: "Image URLs must use HTTPS.",
    };
  }

  if (url.username || url.password) {
    return {
      valid: false,
      code: "IMAGE_URL_CREDENTIALS_BLOCKED",
      message: "Image URLs must not contain embedded credentials.",
    };
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");

  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".test") ||
    hostname.endsWith(".invalid")
  ) {
    return blockedHostResult();
  }

  // WHATWG URL hostnames retain brackets around IPv6 literals.
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    const ipv6 = hostname.slice(1, -1);

    if (isBlockedPerformanceMaxIpv6(ipv6)) {
      return blockedHostResult();
    }
  } else {
    const ipVersion = isIP(hostname);

    if (ipVersion === 4 && isBlockedIpv4(hostname)) {
      return blockedHostResult();
    }

    if (
      ipVersion === 6 &&
      isBlockedPerformanceMaxIpv6(hostname)
    ) {
      return blockedHostResult();
    }

    // Reject numeric forms normalized by URL parsing, including
    // single-integer and hexadecimal representations of IPv4.
    if (ipVersion === 0 && /^\d+$/.test(hostname)) {
      return blockedHostResult();
    }
  }

  url.hash = "";

  return {
    valid: true,
    normalizedUrl: url.toString(),
  };
}
