import crypto from "node:crypto";

export const DEVICE_COOKIE_NAME = "cw_did";
export const DEVICE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year

function getSigningSecret(): string {
  const secret =
    process.env.DEVICE_COOKIE_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.VAPID_PRIVATE_KEY?.trim() ||
    process.env.AZURE_OPENAI_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "cuewise-device-cookie-fallback-key";
  return secret;
}

function signDeviceId(deviceId: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(deviceId)
    .digest("hex");
}

export function createSignedDeviceCookieValue(): {
  deviceId: string;
  cookieValue: string;
} {
  const deviceId = crypto.randomUUID();
  const sig = signDeviceId(deviceId);
  return {
    deviceId,
    cookieValue: `${deviceId}.${sig}`,
  };
}

export function verifySignedDeviceCookieValue(
  rawValue: string | undefined | null
): string | null {
  if (!rawValue) return null;
  const dotIndex = rawValue.indexOf(".");
  if (dotIndex <= 0) return null;

  const deviceId = rawValue.slice(0, dotIndex);
  const providedSig = rawValue.slice(dotIndex + 1);
  if (!deviceId || !providedSig) return null;

  const expectedSig = signDeviceId(deviceId);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return null;

  return crypto.timingSafeEqual(a, b) ? deviceId : null;
}

export function buildRequestFingerprint(headers: Headers): string | null {
  const forwardedFor = headers.get("x-forwarded-for");
  const clientIp =
    forwardedFor?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "";
  const userAgent = headers.get("user-agent")?.trim() || "";

  if (!clientIp && !userAgent) {
    return null;
  }

  return crypto
    .createHash("sha256")
    .update(`${clientIp}|${userAgent}`)
    .digest("hex");
}
