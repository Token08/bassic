import type { MenuItem } from "./types";

function yenAmount(text: string) {
  const amount = text.trim().match(/^¥?\s*(\d{1,3}(?:,\d{3})+|\d+)\s*円?$/)?.[1];
  if (!amount) return undefined;
  const value = Number(amount.replaceAll(",", ""));
  return Number.isSafeInteger(value) ? value : undefined;
}

// Keep a starting price distinct from a fixed price. Never join unrelated numbers.
export function offerPrice(label?: string) {
  const parts = (label || "").normalize("NFKC").trim().split(/[~〜]/);
  const minPrice = yenAmount(parts[0]);
  if (minPrice === undefined || parts.length > 2) return {};
  if (parts.length === 1) return { price: String(minPrice), priceCurrency: "JPY" };

  const maxPrice = yenAmount(parts[1]);
  if (parts[1] && (maxPrice === undefined || maxPrice < minPrice)) return {};
  return {
    priceSpecification: {
      "@type": "PriceSpecification",
      priceCurrency: "JPY",
      minPrice,
      ...(maxPrice === undefined ? {} : { maxPrice })
    }
  };
}

export function menuOffers(menu: MenuItem[], sections: ReadonlySet<string>) {
  return menu
    .filter(item => sections.has(item.category === "drink" ? "drinkSheets" : "foodMenu"))
    .map(item => ({
      "@type": "Offer",
      ...offerPrice(item.price),
      itemOffered: {
        "@type": "MenuItem",
        name: item.name,
        ...(item.description ? { description: item.description } : {})
      }
    }));
}
