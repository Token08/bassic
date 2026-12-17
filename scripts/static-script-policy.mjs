import { createHash } from "node:crypto";

// Static HTML cannot use per-request nonces. Pin only the two inline script
// forms produced by this version of Next; never bless arbitrary CMS markup.
function isNextBootstrap(source) {
  if (source === "(self.__next_f=self.__next_f||[]).push([0])") return true;
  const push = /^self\.__next_f\.push\(([\s\S]+)\)$/.exec(source);
  if (!push) return false;
  const chunk = JSON.parse(push[1]);
  return Array.isArray(chunk) && chunk.length === 2 && chunk[0] === 1 && typeof chunk[1] === "string";
}

export function addScriptPolicy(html) {
  const hashes = new Set();
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\s(?:src="[^"]+"|type="application\/(?:ld\+)?json")/i.test(attrs)) continue;
    const source = body.replace(/\r\n?/g, "\n");
    if (!isNextBootstrap(source)) throw Error("Unexpected inline script in static export");
    const hash = createHash("sha256").update(source).digest("base64");
    hashes.add("'sha256-" + hash + "'");
  }

  // Keep the encoding declaration within the first 1024 bytes, before the
  // potentially long hash list. Frame restrictions must be sent over HTTP.
  const head = /(<head>\s*<meta\s+charset="utf-8"\s*\/?\s*>)(?:<meta http-equiv="Content-Security-Policy" content="[^"]*" data-bassic-scripts>)?/i;
  if (!head.test(html)) throw Error("Missing initial UTF-8 declaration in static export");
  const policy = ["script-src 'self'", ...hashes].join(" ") +
    "; script-src-attr 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";
  const meta = '<meta http-equiv="Content-Security-Policy" content="' + policy + '" data-bassic-scripts>';
  return html.replace(head, (_, prefix) => prefix + meta);
}
