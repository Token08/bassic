import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "out");
const failures = [];

const adminEntry = readFileSync(join(outDir, "admin/index.html"), "utf8");
const adminTarget = "https://bassic-admin.vercel.app/";
if (!adminEntry.includes(`<meta http-equiv="refresh" content="0;url=${adminTarget}"`) ||
    !adminEntry.includes(`href="${adminTarget}"`) || !adminEntry.includes("noindex") ||
    /passwordHash|admin-entry-password|type="password"|<form\b/i.test(adminEntry)) {
  failures.push("The admin entry must go directly to the Google-only admin app");
}

const locales = ["", "en/", "ko/", "zh-hant/", "zh-hans/"];
const pages = ["index.html", "events/index.html", "menu/index.html", "party/index.html", "access/index.html"];

// Staff can rename, replace or hide content. Check the exported pages and
// their visible links independently of the copy and media in the default data.
for (const locale of locales) {
  for (const page of pages) {
    readPage(locale + page);
  }
}

if (readPage("events/index.html").includes("https://www.facebook.com/events/1234567890123456/")) {
  failures.push("Events page contains a demonstration Facebook event URL");
}

const equipmentPdfTag = readPage("party/index.html")
  .match(/<a\b[^>]*\bclass="[^"]*\bequipment-rental-link\b[^"]*"[^>]*>/i)?.[0];
const equipmentPdfLink = equipmentPdfTag
  ?.match(/\bhref="([^"]+)"/i)?.[1];
if (equipmentPdfTag && (!equipmentPdfLink || !/^(?:https:\/\/[^/]+\/|\/assets\/pdf\/)[^?#]*\.pdf(?:[?#].*)?$/i.test(equipmentPdfLink))) {
  failures.push("Party missing a valid equipment rental PDF link");
}

if (/^https:\/\/raw\.githubusercontent\.com\/Token08\/bassic\/main\/public\/assets\/pdf\/uploads\//i.test(equipmentPdfLink || "")) {
  failures.push("Party equipment PDF must use the site-hosted copy");
}

if (failures.length) {
  console.error("Content smoke check failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Content smoke check passed.");

function readPage(file) {
  const path = join(outDir, file);
  if (!existsSync(path)) {
    failures.push(`missing exported page: out/${file}`);
    return "";
  }

  const html = readFileSync(path, "utf8");
  if (!html.trim()) failures.push(`empty exported page: out/${file}`);
  return decodeBasicEntities(html);
}

function decodeBasicEntities(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
    .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, number) => String.fromCodePoint(parseInt(number, 16)));
}
