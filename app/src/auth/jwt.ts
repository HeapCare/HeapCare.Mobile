export interface JwtClaims {
  sub?: string;
  iss?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  preferred_username?: string;
  exp?: number;
  realm_access?: { roles?: string[] };
}

export type WorkspaceMode = "staff" | "patient";

function decodeBase64Url(segment: string): string {
  const padded = segment.replace(/-/g, "+").replace(/_/g, "/");
  const withPadding = padded.padEnd(padded.length + ((4 - (padded.length % 4)) % 4), "=");
  if (typeof globalThis.atob === "function") {
    return globalThis.atob(withPadding);
  }
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  let buffer = 0;
  let bits = 0;
  for (let i = 0; i < withPadding.length; i += 1) {
    const ch = withPadding[i];
    if (ch === "=") break;
    const idx = chars.indexOf(ch);
    if (idx === -1) continue;
    buffer = (buffer << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output += String.fromCharCode((buffer >> bits) & 0xff);
    }
  }
  return output;
}

export function parseJwtClaims(token: string): JwtClaims {
  const parts = token.split(".");
  if (parts.length < 2) return {};
  try {
    return JSON.parse(decodeBase64Url(parts[1])) as JwtClaims;
  } catch {
    return {};
  }
}

const STAFF_ROLE_HINTS = [
  "tenantadmin",
  "hospitaladmin",
  "doctor",
  "clinician",
  "clinicaluser",
  "nurse",
  "pharmacist",
  "patientregistrar",
  "facilitymanager",
  "billing",
  "lab",
  "radiology",
  "staff",
  "admin",
];

export function detectDefaultWorkspace(roles: string[]): WorkspaceMode {
  const lower = roles.map((r) => r.toLowerCase());
  const isStaff = lower.some((role) =>
    STAFF_ROLE_HINTS.some((hint) => role.includes(hint))
  );
  return isStaff ? "staff" : "patient";
}
