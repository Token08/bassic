import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { addScriptPolicy } from "./static-script-policy.mjs";

const header = '<!doctype html><html><head><meta charSet="utf-8"/>';
const bootstrap = "(self.__next_f=self.__next_f||[]).push([0])";
const chunk = 'self.__next_f.push([1,"カレンダー"])';

test("static CSP protects bootstrap scripts and keeps metadata and external files intact", () => {
  const scripts = '<script src="/_next/static/site.js" async=""></script>' +
    '<script type="application/ld+json">{}</script><script id="labels" type="application/json">{}</script>' +
    [bootstrap, chunk, chunk].map(s => "<script>" + s + "</script>").join("");
  const result = addScriptPolicy(header + scripts + "</head></html>");
  assert.ok(result.startsWith(header + '<meta http-equiv="Content-Security-Policy"'));
  assert.ok(result.endsWith(scripts + "</head></html>"));
  assert.equal(addScriptPolicy(result), result, "A second build pass must not duplicate the policy");
  const edited = result.replaceAll(chunk, chunk.replace("カレンダー", "予定"));
  const rebuilt = addScriptPolicy(edited);
  assert.notEqual(rebuilt, edited);
  assert.equal(rebuilt.match(/Content-Security-Policy/g).length, 1);
  assert.equal(result.match(/'sha256-/g).length, 2);
  for (const source of [bootstrap, chunk]) {
    assert.ok(result.includes("'sha256-" + createHash("sha256").update(source).digest("base64") + "'"));
  }
  assert.doesNotMatch(result, /unsafe-inline|unsafe-eval/);
});

test("unexpected executable markup and changed export format stop the build", () => {
  for (const body of ["unrecognized()", chunk + ";other()", "self.__next_f.push([1,other()])"]) {
    assert.throws(() => addScriptPolicy(header + "<script>" + body + "</script>"));
  }
  assert.throws(() => addScriptPolicy("<head></head>"), /UTF-8/);
  assert.match(addScriptPolicy(header + "</head>"), /script-src 'self';/);
});
