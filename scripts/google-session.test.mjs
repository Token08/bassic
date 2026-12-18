import { strict as assert } from "node:assert";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { allowedGoogleEmail, createSessionToken, verifiedGoogleIdentity, verifySessionToken } from "../admin-app/lib/google-session.ts";

const email = `test.${randomBytes(8).toString("hex")}@gmail.com`;
const claims = { email, sub: "test-subject", email_verified: true };

test("only the configured, verified Gmail can start an admin session", () => {
  process.env.ADMIN_GOOGLE_EMAIL = " " + email.toUpperCase() + " ";
  assert.equal(allowedGoogleEmail(), email);
  assert.deepEqual(verifiedGoogleIdentity(claims), { googleEmail: email, googleSubject: claims.sub });
  assert.equal(verifiedGoogleIdentity({ ...claims, email: "other." + email }), null);
  assert.equal(verifiedGoogleIdentity({ ...claims, email_verified: false }), null);
  assert.equal(verifiedGoogleIdentity({ ...claims, sub: "" }), null);
  assert.equal(verifiedGoogleIdentity({ email_verified: true, sub: "test-subject" }), null);
});

test("sessions require the same Google identity on every request, including after a configuration change", () => {
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  process.env.ADMIN_GOOGLE_EMAIL = email;
  const identity = verifiedGoogleIdentity(claims);
  const session = createSessionToken(identity);
  assert.equal(verifySessionToken(session), true);
  assert.equal(verifySessionToken(), false);
  assert.equal(verifySessionToken(createSessionToken({})), false, "reject a legacy session without Google identity");
  assert.equal(verifySessionToken(createSessionToken({ ...identity, googleSubject: "" })), false);
  assert.equal(verifySessionToken(session + ".extra"), false);
  assert.equal(verifySessionToken(session + "x"), false);
  process.env.ADMIN_GOOGLE_EMAIL = "other." + email;
  assert.equal(verifySessionToken(session), false);
  for (const invalid of ["", "test@example.invalid", email + ",other." + email]) {
    process.env.ADMIN_GOOGLE_EMAIL = invalid;
    assert.equal(allowedGoogleEmail(), null);
    assert.equal(verifiedGoogleIdentity(claims), null);
    assert.equal(verifySessionToken(session), false);
  }
  delete process.env.ADMIN_GOOGLE_EMAIL;
  assert.equal(verifySessionToken(session), false);
});

test("sessions expire and cannot be validated after a signing key change", t => {
  process.env.ADMIN_GOOGLE_EMAIL = email;
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  const now = Date.now();
  const time = t.mock.method(Date, "now", () => now);
  const session = createSessionToken(verifiedGoogleIdentity(claims));
  time.mock.mockImplementation(() => now + 12 * 60 * 60 * 1000);
  assert.equal(verifySessionToken(session), false);
  time.mock.mockImplementation(() => now);
  assert.equal(verifySessionToken(session), true);
  process.env.ADMIN_SESSION_SECRET = randomBytes(32).toString("hex");
  assert.equal(verifySessionToken(session), false);
  delete process.env.ADMIN_SESSION_SECRET;
  assert.equal(verifySessionToken(session), false);
});
