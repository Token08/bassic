import type { DrinkMenuSheet, MenuItem } from "./types";

const foodImageBase = "/assets/menu-refresh";

export const drinkMenuSheets = [
  { title: "DRINK MENU 1", src: "/assets/menu-refresh/drinks/drink-menu-2026-01.webp" },
  { title: "DRINK MENU 2", src: "/assets/menu-refresh/drinks/drink-menu-2026-02.webp" },
  { title: "DRINK MENU 3", src: "/assets/menu-refresh/drinks/drink-menu-2026-03.webp" },
  { title: "DRINK MENU 4", src: "/assets/menu-refresh/drinks/drink-menu-2026-04.webp" }
] as const;

export const defaultMenuItems: MenuItem[] = [
  {
    name: "ファズ・カレー",
    price: "¥1,200",
    category: "food",
    image: { url: `${foodImageBase}/fuzz-curry.jpg`, alt: "ファズ・カレー" }
  },
  {
    name: "タコス＆ポテト",
    price: "¥900",
    category: "food",
    image: { url: `${foodImageBase}/tacos-potato.jpg`, alt: "タコス＆ポテト" }
  },
  {
    name: "チョリソーコンパパス",
    price: "¥900",
    category: "food",
    image: { url: `${foodImageBase}/chorizo-con-papas.jpg`, alt: "チョリソーコンパパス" }
  },
  {
    name: "チーズ盛り合わせ",
    price: "¥900",
    category: "food",
    image: { url: `${foodImageBase}/cheese-assortment.jpg`, alt: "チーズ盛り合わせ" }
  },
  {
    name: "ナチョス",
    price: "¥500",
    category: "food",
    image: { url: `${foodImageBase}/nachos.jpg`, alt: "ナチョス" }
  },
  {
    name: "ピリ辛オイルサーディン",
    price: "¥750",
    category: "food",
    image: { url: `${foodImageBase}/spicy-oil-sardine.jpg`, alt: "ピリ辛オイルサーディン" }
  },
  {
    name: "ポークソーセージ",
    price: "¥700",
    category: "food",
    image: { url: `${foodImageBase}/pork-sausage.jpg`, alt: "ポークソーセージ" }
  },
  {
    name: "メキシカンプレーン",
    price: "¥900",
    category: "food",
    image: { url: `${foodImageBase}/mexican-plain.jpg`, alt: "メキシカンプレーン" }
  },
  {
    name: "生ハム盛り合わせ",
    price: "¥900",
    category: "food",
    image: { url: `${foodImageBase}/prosciutto-assortment.jpg`, alt: "生ハム盛り合わせ" }
  },
  {
    name: "本日のパスタ",
    price: "¥1,100~",
    category: "food",
    image: { url: `${foodImageBase}/daily-pasta.jpg`, alt: "本日のパスタ" }
  }
];

// Only advertise these prices while the corresponding printed sheet is on the page.
const sheetDrinks = [
  { sheet: drinkMenuSheets[0].src, name: "ハートランド生", price: "¥700" },
  { sheet: drinkMenuSheets[0].src, name: "自家製サングリア", price: "¥850" },
  { sheet: drinkMenuSheets[3].src, name: "カクテル各種", price: "¥800〜" },
  { sheet: drinkMenuSheets[1].src, name: "ウイスキー各種", price: "¥600〜" },
  { sheet: drinkMenuSheets[0].src, name: "コーヒー焼酎", price: "¥700" }
];

export function publishedMenuItems(menu: MenuItem[] | undefined, sheets: DrinkMenuSheet[]): MenuItem[] {
  // Choose the source before filtering. Even zero published dishes is a valid CMS choice.
  const records = menu?.length ? menu : defaultMenuItems;
  const published = records.filter(item => item.isPublished !== false);
  if (records.some(item => item.category === "drink")) return published;

  const images = new Set(sheets.map(sheet => sheet.image?.url || sheet.src));
  const drinks = sheetDrinks
    .filter(item => images.has(item.sheet))
    .map(({ name, price, sheet }): MenuItem => ({ category: "drink", name, price, printedOn: sheet }));
  return [...published, ...drinks];
}
