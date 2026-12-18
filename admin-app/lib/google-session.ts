import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const cookieName = "bassic_admin_session";
export const maxAgeSeconds = 60 * 60 * 12;

export function allowedGoogleEmail() {
  const email = process.env.ADMIN_GOOGLE_EMAIL?.trim().toLowerCase();
  return email && /^[a-z0-9.]+@gmail\.com$/.test(email) ? email : null;
}

export function verifiedGoogleIdentity(payload?: {
  sub?: string;
  email?: string;
  email_verified?: boolean;
}) {
  const email = allowedGoogleEmail();
  if (!email || payload?.email_verified !== true || payload.email?.toLowerCase() !== email || !payload.sub) {
    return null;
  }

  return { googleSubject: payload.sub, googleEmail: email };
}

type GoogleIdentity = NonNullable<ReturnType<typeof verifiedGoogleIdentity>>;
type SessionPayload = GoogleIdentity & { exp: number; nonce: string };

function sign(value: string) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 24) throw new Error("Missing session configuration");
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function createSessionToken(identity: GoogleIdentity) {
  const payload: SessionPayload = {
    exp: Math.floor(Date.now() / 1000) + maxAgeSeconds,
    nonce: randomBytes(16).toString("hex"),
    googleSubject: identity.googleSubject,
    googleEmail: identity.googleEmail
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifySessionToken(token?: string | null) {
  const email = allowedGoogleEmail();
  if (!token || !email) return false;

  const parts = token.split(".");
  const [encoded, signature] = parts;
  if (parts.length !== 2 || !encoded || !signature) return false;

  try {
    const actual = Buffer.from(signature);
    const expected = Buffer.from(sign(encoded));
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    return typeof payload.googleSubject === "string" && payload.googleSubject.length > 0 &&
      payload.googleEmail === email && Number.isSafeInteger(payload.exp) &&
      payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
