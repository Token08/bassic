import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const locales = ["", "en/", "ko/", "zh-hant/", "zh-hans/"];
const pages = ["index.html", "events/index.html", "menu/index.html", "party/index.html", "access/index.html"];

function readExport(file) {
  const path = join(process.cwd(), "out", file);
  return existsSync(path) ? readFileSync(path, "utf8") : undefined;
}

export function checkContent(read = readExport, basePath = process.env.NEXT_PUBLIC_BASE_PATH || "") {
  const failures = [];
  const adminEntry = read("admin/index.html") || "";
  const adminTarget = "https://bassic-admin.vercel.app/";
  if (!adminEntry.includes(`<meta http-equiv="refresh" content="0;url=${adminTarget}"`) ||
      !adminEntry.includes(`href="${adminTarget}"`) || !adminEntry.includes("noindex") ||
      /passwordHash|admin-entry-password|type="password"|<form\b/i.test(adminEntry)) {
    failures.push("The admin entry must go directly to the Google-only admin app");
  }

  for (const locale of locales) {
    for (const page of pages) {
      const file = locale + page;
      const html = read(file);
      if (!html?.trim()) {
        failures.push(`${html == null ? "missing" : "empty"} exported page: out/${file}`);
        continue;
      }

      if (page === "menu/index.html") {
        // The editor can rename, replace or hide everything on the menu.
        // Check the actual page, not sample copy or text embedded in Next.js data.
        const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<!--[\s\S]*?-->/gi, "");
        const route = markup.match(/<div\b[^>]*\sdata-visual-page="([^"]+)"/i)?.[1];
        if (route !== `/${locale}menu/` || !/<main\b[^>]*>[\s\S]*?<\/main>/i.test(markup)) {
          failures.push(`wrong or incomplete menu page: out/${file}`);
        }
      }

      if (file === "events/index.html" && decodeBasicEntities(html).includes("https://www.facebook.com/events/1234567890123456/")) {
        failures.push("Events page contains a demonstration Facebook event URL");
      }
      if (file === "party/index.html") checkEquipmentLink(decodeBasicEntities(html), failures, basePath);
    }
  }
  return failures;
}

function checkEquipmentLink(html, failures, basePath) {
  const equipmentPdfTag = html
    .match(/<a\b[^>]*\bclass="[^"]*\bequipment-rental-link\b[^"]*"[^>]*>/i)?.[0];
  const equipmentPdfLink = equipmentPdfTag
    ?.match(/\bhref="([^"]+)"/i)?.[1];
  const localPdf = equipmentPdfLink?.startsWith(`${basePath}/assets/pdf/`) &&
    /^[^?#]*\.pdf(?:[?#].*)?$/i.test(equipmentPdfLink);
  const hostedPdf = /^https:\/\/[^/]+\/[^?#]*\.pdf(?:[?#].*)?$/i.test(equipmentPdfLink || "");
  if (equipmentPdfTag && !localPdf && !hostedPdf) {
    failures.push("Party missing a valid equipment rental PDF link");
  }

  if (/^https:\/\/raw\.githubusercontent\.com\/Token08\/bassic\/main\/public\/assets\/pdf\/uploads\//i.test(equipmentPdfLink || "")) {
    failures.push("Party equipment PDF must use the site-hosted copy");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const failures = checkContent();
  if (failures.length) {
    console.error("Content smoke check failed:");
    for (const failure of failures) console.error(`- ${failure}`);
    process.exitCode = 1;
  } else {
    console.log("Content smoke check passed.");
  }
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
