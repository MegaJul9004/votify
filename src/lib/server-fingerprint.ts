import { createHash } from "node:crypto";

const SIGNAL_HEADERS = [
  "user-agent",
  "accept-language",
  "sec-ch-ua",
  "sec-ch-ua-mobile",
  "sec-ch-ua-platform",
  "sec-ch-ua-arch",
  "sec-ch-ua-bitness",
  "sec-ch-ua-model",
] as const;

function getPepper(): string {
  return (
    process.env.VOTIFY_FINGERPRINT_PEPPER?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    "votify-fp-v1"
  );
}

/**
 * Extracts non-IP request/TLS handshake headers to pair with the browser fingerprint.
 * Explicitly excludes IP headers so household/school/Wi-Fi users are never blocked.
 */
export function extractServerHandshakeSignals(headers: Headers): string {
  return SIGNAL_HEADERS.map((name) => {
    const val = headers.get(name)?.trim() ?? "";
    return `${name}:${val}`;
  }).join("|");
}

export function hashVoterToken(rawToken: string): string {
  const normalized = rawToken.trim();
  return createHash("sha256")
    .update(`token:${getPepper()}:${normalized}`)
    .digest("hex");
}

export function hashDeviceFingerprint(
  clientFp: string,
  serverSignals: string,
): string {
  const normalizedClient = clientFp.trim();
  return createHash("sha256")
    .update(`fp:${getPepper()}:${normalizedClient}:${serverSignals}`)
    .digest("hex");
}
