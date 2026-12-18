// Test processes only. Never use a hosted session or a real Google account.
// Configure the loopback Next server before it starts, with a fresh signing key per run.
import { randomBytes } from "node:crypto";
import { cookieName, createSessionToken, verifiedGoogleIdentity } from "../admin-app/lib/google-session.ts";

export function isolatedGoogleSession() {
  if (process.env.VERCEL) throw new Error("Local checks only");
  const email = `fixture.${randomBytes(8).toString("hex")}@gmail.com`;
  Object.assign(process.env, {
    ADMIN_GOOGLE_EMAIL: email,
    ADMIN_GOOGLE_CLIENT_ID: "isolated.apps.example.invalid",
    ADMIN_GOOGLE_CLIENT_SECRET: "isolated-provider",
    ADMIN_GOOGLE_ORIGIN: "https://isolated.example.invalid",
    ADMIN_SESSION_SECRET: randomBytes(32).toString("hex")
  });
  const identity = verifiedGoogleIdentity({ sub: "local-test-user", email, email_verified: true });
  if (!identity) throw new Error("Failed to set up isolated Google identity");
  return `${cookieName}=${createSessionToken(identity)}`;
}
