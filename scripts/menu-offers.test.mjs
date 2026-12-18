import assert from "node:assert/strict";
import test from "node:test";
import { defaultMenuItems, drinkMenuSheets, publishedMenuItems } from "../lib/menu-data.ts";
import { menuOffers, offerPrice } from "../lib/menu-offers.ts";

const sections = new Set(["foodMenu", "drinkSheets"]);
const dishes = Array.from({ length: 11 }, (_, i) => ({
  name: "CMS " + (i + 1), category: "food", price: (600 + i) + "円", isPublished: true
}));
const foods = items => items.filter(item => item.category === "food");
const drinks = items => items.filter(item => item.category === "drink");

test("published CMS dishes are never padded or replaced based on their count", () => {
  for (let count = 1; count <= dishes.length; count++) {
    const records = dishes.slice(0, count);
    const result = publishedMenuItems(records, drinkMenuSheets);
    assert.deepEqual(foods(result), records);
    assert.equal(drinks(result).length, 5);
  }
});

test("unpublishing one or all ten records keeps those dishes out of both the page and catalog", () => {
  for (let count = 0; count <= 10; count++) {
    const records = dishes.slice(0, 10).map((item, i) => ({ ...item, isPublished: i < count }));
    const result = publishedMenuItems(records, drinkMenuSheets);
    const expected = dishes.slice(0, count);
    assert.deepEqual(foods(result), expected);
    assert.deepEqual(menuOffers(result, new Set(["foodMenu"])).map(o => o.itemOffered.name), expected.map(d => d.name));
    assert.equal(menuOffers(result, new Set(["drinkSheets"])).length, 5);
    assert.deepEqual(menuOffers(result, new Set()), []);
  }
});

test("an unconfigured menu uses the same food list as the editor and the verified sheet prices", () => {
  const items = publishedMenuItems(undefined, drinkMenuSheets);
  assert.deepEqual(foods(items), defaultMenuItems);
  const offers = new Map(menuOffers(items, sections).map(o => [o.itemOffered.name, o]));
  for (const [name, expected] of [["ハートランド生", "700"], ["自家製サングリア", "850"], ["コーヒー焼酎", "700"]]) {
    assert.equal(offers.get(name).price, expected);
    assert.equal(offers.get(name).priceCurrency, "JPY");
    assert.equal(offers.get(name).priceSpecification, undefined);
  }
  for (const [name, minPrice] of [["カクテル各種", 800], ["ウイスキー各種", 600], ["本日のパスタ", 1100]]) {
    assert.equal(offers.get(name).price, undefined);
    assert.deepEqual(offers.get(name).priceSpecification, { "@type": "PriceSpecification", minPrice, priceCurrency: "JPY" });
  }
});

test("only current sheets contribute default drink prices and CMS drink choices take precedence", () => {
  const replacement = { image: { url: "/new.webp" }, src: drinkMenuSheets[0].src };
  assert.deepEqual(drinks(publishedMenuItems(dishes, [replacement])), []);
  assert.deepEqual(drinks(publishedMenuItems(dishes, [replacement, drinkMenuSheets[1]])).map(d => d.name), ["ウイスキー各種"]);
  const drink = { name: "CMS Drink", category: "drink", price: "¥650" };
  assert.deepEqual(publishedMenuItems([drink], drinkMenuSheets), [drink]);
  assert.deepEqual(publishedMenuItems([dishes[0], { ...drink, isPublished: false }], drinkMenuSheets), [dishes[0]]);
});

test("yen amounts preserve lower bounds and ranges without concatenating unrelated numbers", () => {
  for (const label of ["1200", "1,200円", "¥1,200", "￥１，２００", " 1,200 円 "]) {
    assert.deepEqual(offerPrice(label), { price: "1200", priceCurrency: "JPY" });
  }
  for (const label of ["¥1,100~", "1,100円〜", "１，１００円～"]) {
    assert.deepEqual(offerPrice(label), { priceSpecification: { "@type": "PriceSpecification", minPrice: 1100, priceCurrency: "JPY" } });
  }
  assert.deepEqual(offerPrice("800円〜1,500円"), {
    priceSpecification: { "@type": "PriceSpecification", minPrice: 800, maxPrice: 1500, priceCurrency: "JPY" }
  });
  for (const label of [undefined, "", "時価", "お問い合わせ", "¥8,00", "2杯 1,200円", "600 / 800", "900〜750", "600〜800〜900"]) {
    assert.deepEqual(offerPrice(label), {});
  }
});
