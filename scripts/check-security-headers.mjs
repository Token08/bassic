import assert from "node:assert/strict";
import { addScriptPolicy } from "./static-script-policy.mjs";

// Only anonymous GETs to known public URLs. Never follow an unexpected Location.
const admin = "bassic-admin.vercel.app";

async function read(url) {
  return fetch(url, {
    credentials: "omit",
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
}

async function check(host, path, status = 200) {
  const target = host + path;
  const isAdmin = host === admin;
  if (!path.startsWith("/api/")) {
    const redirect = await read("http://" + target);
    await redirect.body?.cancel();
    assert.equal(redirect.status, isAdmin ? 308 : 301, target + " redirect");
    assert.ok(redirect.headers.get("location") === "https://" + target, target + " location");
    assert.ok(!redirect.headers.has("strict-transport-security"), target + " HSTS on HTTP");
  }

  const response = await read("https://" + target);
  const headers = response.headers;
  const body = await response.text();
  assert.equal(response.status, status, target + " HTTPS");
  const age = /(?:^|;\s*)max-age=(\d+)/i.exec(headers.get("strict-transport-security"));
  assert.ok(Number(age?.[1]) >= 604800, target + " HSTS");
  assert.equal(headers.get("x-content-type-options"), "nosniff", target);
  assert.equal(headers.get("x-frame-options"), "DENY", target);
  assert.equal(headers.get("referrer-policy"), isAdmin ? "no-referrer" : "strict-origin-when-cross-origin", target);
  for (const feature of ["camera", "microphone", "geolocation", "payment", "usb"]) {
    assert.ok(headers.get("permissions-policy")?.split(/,\s*/).includes(feature + "=()"), target + " " + feature);
  }
  const policy = headers.get("content-security-policy") || "";
  const rules = policy.split(/;\s*/);
  assert.ok(rules.includes("frame-ancestors 'none'"), target + " frame policy");

  if (!isAdmin) {
    assert.ok(rules.includes("upgrade-insecure-requests"), target + " insecure resources");
    assert.ok(addScriptPolicy(body) === body, target + " static script policy");
    return;
  }
  assert.ok(!headers.has("x-powered-by"), target + " server signature");
  assert.ok(headers.get("cache-control")?.includes("no-store"), target + " cache");
  if (path.startsWith("/api/")) {
    assert.ok(rules.includes("default-src 'none'"), target + " API policy");
    if (path === "/api/session") assert.equal(JSON.parse(body).authenticated, false);
    return;
  }

  const scriptRule = rules.find(rule => rule.startsWith("script-src ")) || "";
  const nonce = /'nonce-([^']+)'/.exec(scriptRule)?.[1];
  assert.ok(nonce && scriptRule.includes("'strict-dynamic'") && !scriptRule.includes("'unsafe-"), "Admin script policy");
  const scripts = [...body.matchAll(/<script\b([^>]*)>/gi)];
  assert.ok(scripts.length && scripts.every(([, attrs]) => attrs.includes(' nonce="' + nonce + '"')), "Admin script coverage");
  return nonce;
}

for (const host of ["bassic.jp", "www.bassic.jp"]) {
  for (const path of ["/", "/admin/", "/events/?from=home&lang=ja"]) await check(host, path);
  console.log(host, "HTTPS, headers and static script hashes passed.");
}
const first = await check(admin, "/");
assert.ok(first !== await check(admin, "/"), "Admin nonce must change per request");
await check(admin, "/api/session");
await check(admin, "/api/visual-editor", 401);
console.log(admin, "HTTPS, headers, script nonces and anonymous API checks passed.");
