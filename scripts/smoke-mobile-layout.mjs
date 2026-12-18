// Run against a built site with the same browser settings as smoke:menu-gallery.
// npm run smoke:mobile -- http://127.0.0.1:3000
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, test } from "node:test";

const { chromium } = createRequire(import.meta.url)(
  process.env.BASSIC_QA_PLAYWRIGHT || "playwright-core",
);
const origin = process.argv[2] || "http://127.0.0.1:3000";
const browser = await chromium.launch({
  executablePath: process.env.BASSIC_QA_CHROMIUM,
});
after(() => browser.close());

async function mobile(t, width = 320, height = 568) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(7000);
  // Test the site's frame dimensions independently of third-party content.
  await page.route(/^https:\/\/(?:[^/]+\.)?google\.com\//, (route) =>
    route.fulfill({ contentType: "text/html", body: "<html></html>" }),
  );
  const visit = async (path) => {
    const response = await page.goto(new URL(path, origin).href, { timeout: 30000 });
    assert.equal(response.status(), 200, path);
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() =>
      document.documentElement.scrollWidth <= innerWidth), path);
  };
  return { page, visit };
}

async function center(locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}

test("short screens can scroll to the last language without moving the page", async (t) => {
  const { page, visit } = await mobile(t, 568, 320);
  await visit("/");
  const menu = page.locator(".mobile-menu");
  await menu.locator(":scope > summary").tap();
  const nav = menu.locator("nav");
  assert.ok(await nav.evaluate((el) =>
    el.scrollHeight > el.clientHeight &&
    ["auto", "scroll"].includes(getComputedStyle(el).overflowY) &&
    el.getBoundingClientRect().bottom <= innerHeight,
  ));
  await nav.locator(".language-switcher summary").tap();
  const last = nav.locator(".language-switcher a").last();
  await last.scrollIntoViewIfNeeded();
  assert.ok(await nav.evaluate((el) => el.scrollTop > 0 && scrollY === 0));
  const href = await last.getAttribute("href");
  await last.tap();
  await page.waitForURL(new URL(href, origin).href);
});

test("hero controls receive taps and fixed actions return below the hero", async (t) => {
  const { page, visit } = await mobile(t);
  for (const path of ["/", "/events/", "/en/"]) {
    await visit(path);
    const bar = page.locator(".mobile-cta");
    await bar.waitFor({ state: "hidden" });
    const links = page.locator(".hero-actions a");
    assert.ok(await links.count());
    for (const link of await links.all()) {
      await center(link);
      assert.ok(await link.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }), path);
    }
    await center(page.locator("footer"));
    await bar.waitFor({ state: "visible" });
    await page.locator(".mobile-menu > summary").tap();
    await bar.waitFor({ state: "hidden" });
    await page.locator(".mobile-menu > summary").tap();
    await bar.waitFor({ state: "visible" });
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await bar.waitFor({ state: "hidden" });
  }
});

test("the calendar frame allows a full month grid at 320px", async (t) => {
  const { page, visit } = await mobile(t);
  await visit("/events/");
  const box = await page.locator(".event-calendar-frame").boundingBox();
  assert.ok(box.width >= 300 && box.x >= 0 && box.x + box.width <= 320);
});

test("localized menu links land on the complete menu below the header", async (t) => {
  const { page, visit } = await mobile(t, 390, 844);
  for (const locale of ["en", "ko", "zh-hant", "zh-hans"]) {
    await visit(`/${locale}/menu/`);
    const link = page.locator(".home-menu-teaser .text-link");
    assert.equal(await link.getAttribute("hreflang"), "ja");
    await center(link);
    await link.tap();
    await page.waitForURL(new URL("/menu/#menu-list", origin).href);
    await page.waitForFunction(() => {
      const top = document.querySelector("#menu-list")?.getBoundingClientRect().top;
      return top >= document.querySelector("header").getBoundingClientRect().bottom &&
        top < innerHeight / 2;
    });
    for (const group of ["food", "drink"]) {
      assert.ok(await page.locator(`#menu-list [data-gallery="${group}"]`).count());
    }
  }
});

test("large headings and English booking labels fit with intact icons", async (t) => {
  const { page, visit } = await mobile(t);
  const session = await page.context().newCDPSession(page);
  await session.send("Page.setFontSizes", { fontSizes: { standard: 20 } });
  for (const path of ["/events/", "/menu/", "/party/", "/access/", "/en/menu/"]) {
    await visit(path);
    const fits = await page.evaluate(() => {
      const elements = document.querySelectorAll(".hero h1, .hero-actions a");
      const base = getComputedStyle(document.documentElement).fontSize;
      return base === "20px" && elements.length > 1 && [...elements].every((el) => {
        const box = el.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el);
        const text = range.getBoundingClientRect();
        return text.left >= box.left - 1 && text.right <= box.right + 1 &&
          box.right <= innerWidth && box.left >= 0 &&
          (!el.matches("a") || el.querySelector("svg")?.getBoundingClientRect().width >= 18);
      });
    });
    assert.ok(fits, path);
    await page.setViewportSize({ width: 844, height: 390 });
    const logo = await page.locator(".hero-logo").boundingBox();
    const intro = await page.locator(".hero-content").boundingBox();
    assert.ok(logo.y + logo.height <= intro.y, path);
    await page.setViewportSize({ width: 320, height: 568 });
  }
});

test("closing a different gallery image keeps the current scroll position", async (t) => {
  const { page, visit } = await mobile(t, 390, 844);
  await visit("/menu/");
  for (const group of ["drink", "food", "drink"]) {
    const trigger = page.locator(`button[data-gallery="${group}"]`).first();
    await center(trigger);
    const before = await page.evaluate(() => scrollY);
    await trigger.tap();
    await page.locator("dialog[open] .image-modal-close").tap();
    await page.locator("dialog").waitFor({ state: "detached" });
    assert.ok(await trigger.evaluate((el) => el === document.activeElement));
    const after = await page.evaluate(() => scrollY);
    assert.ok(Math.abs(after - before) <= 1, `${group}: ${before} → ${after}`);
  }
});

test("drink page indicators have full touch targets and respond at their edges", async (t) => {
  const { page, visit } = await mobile(t);
  await visit("/menu/");
  const dots = page.locator("[data-drink-index]");
  assert.ok((await dots.count()) > 1);
  for (const dot of await dots.all()) {
    const box = await dot.boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44);
  }
  const last = dots.last();
  await center(last);
  await last.tap({ position: { x: 4, y: 4 } });
  await page.locator('[data-drink-index][aria-current="true"]:last-child').waitFor();
  const sheet = page.locator(".drink-menu-sheet").last();
  await page.waitForFunction((el) => {
    const track = el.parentElement.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return box.left >= track.left - 1 && box.right <= track.right + 1;
  }, await sheet.elementHandle());
});
