import { Children, isValidElement, type HTMLAttributes, type ReactNode } from "react";
import { assetPath } from "./assets";
import type { MenuItem } from "./types";

type ElementProps = HTMLAttributes<HTMLElement> & {
  "data-record"?: string;
  "data-gallery"?: string;
  src?: string;
};

// Visual edits are applied after CMS filtering. Read the final cards and sheet images
// so hidden, renamed, reordered or duplicated items agree with the page.
export function renderedMenu(tree: ReactNode, items: MenuItem[]): MenuItem[] {
  const sources = new Map(items.filter(item => item.id).map(item => ["menu:" + item.id, item]));
  const foods: MenuItem[] = [];
  const sheets = new Set<string>();

  function visit(node: ReactNode, card?: MenuItem, inDrinkGallery = false) {
    if (Array.isArray(node)) {
      node.forEach(child => visit(child, card, inDrinkGallery));
      return;
    }
    if (!isValidElement<ElementProps>(node)) return;
    const { type, props } = node;
    if (props.hidden || props.style?.display === "none") return;

    if (type === "article" && props.className?.split(/\s+/).includes("menu-card")) {
      const food: MenuItem = { category: "food", name: "" };
      visit(props.children, food);
      const source = sources.get(props["data-record"] || "");
      if (source?.name === food.name) food.description = source.description;
      if (food.name) foods.push(food);
      return;
    }
    if (card && (type === "h3" || type === "strong")) {
      const text = Children.toArray(props.children)
        .filter(child => typeof child === "string" || typeof child === "number").join("").trim();
      if (type === "h3") card.name = text;
      else card.price = text;
      return;
    }
    if (inDrinkGallery && type === "img" && props.src) sheets.add(props.src);
    visit(props.children, card, inDrinkGallery || props["data-gallery"] === "drink");
  }

  visit(tree);
  const drinks = items.filter(item => item.category === "drink" && sheets.size > 0 &&
    (!item.printedOn || sheets.has(assetPath(item.printedOn))));
  return [...foods, ...drinks];
}
