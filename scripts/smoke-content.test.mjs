import assert from "node:assert/strict";
import test from "node:test";
import { checkContent } from "./smoke-content.mjs";

const menuFiles = ["", "en/", "ko/", "zh-hant/", "zh-hans/"].map(locale => locale + "menu/index.html");

// The handoff check runs before the build. Exercise the same validator entirely in memory.
function fixture(file) {
  if (file === "admin/index.html") {
    return '<meta http-equiv="refresh" content="0;url=https://bassic-admin.vercel.app/"><meta name="robots" content="noindex"><a href="https://bassic-admin.vercel.app/">Admin</a>';
  }
  const route = "/" + file.replace(/index\.html$/, "");
  return `<div data-visual-page="${route}"><main><h1>今週のおすすめ</h1></main></div>`;
}

function withPage(path, html) {
  return checkContent(file => file === path ? html : fixture(file));
}

test("staff can change menu copy and photos or hide sections without restoring sample content", () => {
  const edited = fixture("menu/index.html").replace("</main>",
    '<article class="menu-card"><button data-gallery="food"><img src="/assets/new.webp" alt="新作"></button><h3>季節の一皿</h3></article></main>');
  assert.deepEqual(withPage("menu/index.html", edited), []);
  assert.deepEqual(withPage("menu/index.html", '<div data-visual-page="/menu/"><main></main></div>'), []);
});

test("a missing or empty menu export is reported for each language", () => {
  for (const file of menuFiles) {
    assert.deepEqual(withPage(file, undefined), [`missing exported page: out/${file}`]);
    assert.deepEqual(withPage(file, "  \n"), [`empty exported page: out/${file}`]);
  }
});

test("a wrong route, wrong language or missing main cannot pass as a menu page", () => {
  for (const file of menuFiles) {
    const other = file === "menu/index.html" ? "en/menu/index.html" : "menu/index.html";
    for (const html of [
      fixture(other), fixture("events/index.html"),
      fixture(file).replace(/<main>.*<\/main>/, ""),
      `<script>${fixture(file)}</script><!--${fixture(file)}-->`
    ]) {
      assert.deepEqual(withPage(file, html), [`wrong or incomplete menu page: out/${file}`]);
    }
  }
});

test("content checks still reject the old admin gate, demo events and invalid equipment links", () => {
  assert.match(withPage("admin/index.html", fixture("admin/index.html") + '<input type="password">')[0], /admin entry/);
  assert.match(withPage("events/index.html", "https://www.facebook.com/events/1234567890123456/")[0], /demonstration/);
  assert.match(withPage("party/index.html", '<a class="equipment-rental-link" href="/missing">')[0], /valid equipment/);
  assert.match(withPage("party/index.html",
    '<a class="equipment-rental-link" href="https://raw.githubusercontent.com/Token08/bassic/main/public/assets/pdf/uploads/file.pdf">')[0], /site-hosted/);
});

test("the equipment PDF must use the configured site path or an HTTPS URL", () => {
  const check = (href, basePath) => checkContent(file => file === "party/index.html"
    ? `<a class="equipment-rental-link" href="${href}">PDF</a>`
    : fixture(file), basePath);
  assert.deepEqual(check("/assets/pdf/list.pdf", ""), []);
  assert.deepEqual(check("/bassic/assets/pdf/list.pdf?v=2", "/bassic"), []);
  assert.deepEqual(check("https://files.example.org/list.pdf", "/bassic"), []);
  for (const href of ["/assets/pdf/list.pdf", "/other/assets/pdf/list.pdf", "/bassic/assets/pdf/list.txt"]) {
    assert.match(check(href, "/bassic")[0], /valid equipment/);
  }
});
