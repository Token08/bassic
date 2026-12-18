// Run against a built site with BASSIC_QA_PLAYWRIGHT and BASSIC_QA_CHROMIUM,
// e.g. npm run smoke:menu-gallery -- http://127.0.0.1:3000
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, test } from "node:test";

const { chromium } = createRequire(import.meta.url)(
  process.env.BASSIC_QA_PLAYWRIGHT || "playwright-core",
);
const menu = new URL("/menu/", process.argv[2] || "http://127.0.0.1:3000");
const browser = await chromium.launch({
  executablePath: process.env.BASSIC_QA_CHROMIUM,
});
after(() => browser.close());

// A browser touch sequence exercises native panning and pointercancel. Directly
// firing pointer events from page JS would miss those interactions.
async function gesture(page, touch, dx, dy, mode = "swipe") {
  const img = page.locator("dialog[open] img");
  await img.evaluate((image) => image.decode());
  const box = await img.boundingBox();
  assert.ok(box, "The expanded photo must be visible");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const steps = 8;
  if (touch) {
    const send = (type, touchPoints) =>
      touch.send("Input.dispatchTouchEvent", { type, touchPoints });
    const points = (offset) => {
      const first = { id: 1, x: x + dx * offset, y: y + dy * offset };
      return mode === "multi"
        ? [first, { id: 2, x: first.x + 50, y: first.y + 20 }]
        : [first];
    };
    await send("touchStart", points(0));
    for (let i = 1; i <= steps; i++) {
      await send("touchMove", points(i / steps));
    }
    await send(mode === "cancel" ? "touchCancel" : "touchEnd", []);
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps });
    await page.mouse.up();
  }
}

for (const [width, height, mobile] of [
  [1280, 800, false],
  [320, 568, true],
  [390, 844, true],
  [844, 390, true],
]) {
  test(`${mobile ? "touch" : "mouse"} ${width}x${height}`, async (t) => {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 2 : 1,
    });
    t.after(() => context.close());
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const touch = mobile ? await context.newCDPSession(page) : null;
    const press = (locator) => mobile ? locator.tap() : locator.click();
    await page.goto(menu.href, { waitUntil: "networkidle", timeout: 30000 });
    const dialog = page.locator("dialog[open]");
    for (const kind of ["food", "drink"]) {
      const cards = page.locator(`button[data-gallery="${kind}"]`);
      const sources = await cards.locator("img").evaluateAll((imgs) =>
        imgs.map((img) => img.getAttribute("src")),
      );
      assert.ok(sources.length >= 2, `Need two ${kind} photos`);
      const trigger = cards.first();
      await press(trigger);
      await dialog.waitFor();
      const current = async (index, label) => {
        assert.equal(
          await dialog.locator("img").getAttribute("src"),
          sources.at(index),
          `${kind}: ${label}`,
        );
        const overflow = await dialog.evaluate((el) => el.scrollWidth - el.clientWidth);
        assert.equal(overflow, 0, "No horizontal scrollbar");
      };
      await current(0, "open");
      await press(dialog.locator("img"));
      await current(0, "ignore a tap");
      await gesture(page, touch, -20, 1);
      await current(0, "ignore short movement");
      await gesture(page, touch, -100, 3);
      await current(1, "left moves once to next image");
      await gesture(page, touch, 100, -3);
      await current(0, "right moves back");
      await gesture(page, touch, 100, 0);
      await current(-1, "wrap to last image");
      await gesture(page, touch, -100, 0);
      await current(0, "wrap to first image");
      await gesture(page, touch, -55, 90);
      await current(0, "ignore mostly vertical movement");
      if (mobile) {
        await gesture(page, touch, -90, 0, "cancel");
        await current(0, "ignore cancelled touch");
        await gesture(page, touch, -90, 0, "multi");
        await current(0, "ignore two-finger gestures");
      }
      await gesture(page, touch, 4 - width / 2, 0);
      await current(1, "finish on the backdrop without dismissing");
      await press(dialog.getByRole("button", { name: "前へ", exact: true }));
      await current(0, "previous button");
      await press(dialog.getByRole("button", { name: "次へ", exact: true }));
      await current(1, "next button");
      await page.keyboard.press("ArrowLeft");
      await current(0, "left arrow");
      if (mobile) {
        await press(dialog.getByRole("button", { name: "閉じる", exact: true }));
      } else {
        await page.keyboard.press("Escape");
      }
      await dialog.waitFor({ state: "detached" });
      assert.ok(await trigger.evaluate((el) => document.activeElement === el));
    }
    assert.deepEqual(errors, []);
  });
}
