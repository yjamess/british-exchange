/**
 * Everyday basket catalogue — the ONS items in the pin, read from row notes
 * (`item=`, `size=`, `category1=`, `category2=`). The ten featured items keep their own drawn
 * specimens (b-<slug>.png); every other item shows a generic plate for its kind
 * (b-type-<type>.png), chosen from its ONS sub-group or, where the name says what the thing is,
 * from the name. No item is drawn one by one.
 */

import type { Observation } from "@/lib/api";
import { BASKET_ITEMS } from "./inflation-model";

export type BasketType =
  | "bottle"
  | "pint"
  | "tin"
  | "box"
  | "packet"
  | "jar"
  | "carton"
  | "fruit"
  | "veg"
  | "meat"
  | "meal"
  | "toiletry"
  | "textile"
  | "kitchenware"
  | "appliance"
  | "chair"
  | "tools"
  | "ticket"
  | "bike"
  | "car"
  | "whitegoods"
  | "bed"
  | "table"
  | "cabinet"
  | "sofa"
  | "lamp"
  | "stationery"
  | "fuel"
  | "cleaning"
  | "garage"
  | "salon"
  | "blocks"
  | "helmet"
  | "suitcase";

export type CatalogueItem = {
  slug: string;
  label: string;
  size: string | null;
  group: string;
  subgroup: string;
  featured: boolean;
  plate: string;
};

/** Plain names for the ONS top-level groups, in shelf order. */
export const BASKET_GROUPS: { id: string; label: string }[] = [
  { id: "Food and drink", label: "Food and drink" },
  { id: "Food and drink establishments", label: "Eating and drinking out" },
  { id: "Household items", label: "Household" },
  { id: "Health", label: "Health" },
  { id: "Services", label: "Services" },
  { id: "Transport", label: "Transport" },
];

/** ONS sub-group → generic plate. Keyed by "group|subgroup" where a sub-group name repeats. */
const TYPE_FOR: Record<string, BasketType> = {
  "Food and drink|Alcohol": "bottle",
  Bakery: "packet",
  Biscuits: "packet",
  Breakfast: "box",
  "Butter, spreads and oils": "jar",
  "Chilled food": "box",
  "Chocolate and sweets": "packet",
  "Coffee, tea and cocoa": "jar",
  "Cooked meats": "packet",
  Crisps: "packet",
  Dairy: "carton",
  Fish: "meat",
  "Fresh fruit": "fruit",
  "Fresh vegetables": "veg",
  "Frozen food": "box",
  "Jams, marmalades and honey": "jar",
  Meat: "meat",
  "Other food": "packet",
  Potatoes: "veg",
  "Sauces, pickles, chutney": "jar",
  "Soft drinks": "bottle",
  "Store cupboard": "tin",
  "Food and drink establishments|Alcohol": "pint",
  "Fast food and take aways": "meal",
  "Pubs, restaurants and cafes": "meal",
  Schools: "meal",
  "Glasses and contact lenses": "toiletry",
  "Personal health": "toiletry",
  "Personal hygiene and wellness": "toiletry",
  "Bed linen": "textile",
  "Carpets, rugs and flooring": "textile",
  "Chinaware and glassware": "kitchenware",
  Cleaning: "cleaning",
  Cookware: "kitchenware",
  Electrical: "appliance",
  "Furnishing fabrics and curtains": "textile",
  Furniture: "cabinet",
  "Household items|Maintenance and repair": "tools",
  "Solid and liquid fuels": "fuel",
  Stationary: "stationery",
  Travel: "suitcase",
  Care: "blocks",
  Hairdressing: "salon",
  "Services|Health": "ticket",
  "Services|Maintenance and repair": "tools",
  Other: "ticket",
  "Bikes and cycling equipment": "bike",
  "Transport|Services": "garage",
  "Spare parts": "garage",
  "Vehicle hire": "car",
};

/** Item names that say what the thing is beat the sub-group. Food names only apply to food and drink. */
const FOOD_BY_NAME: [RegExp, BasketType][] = [
  [/\bcans?\b/i, "tin"],
  [/\b(pint|draught|lager|bitter|cider|ale)\b/i, "pint"],
  [/\b(wine|champagne|gin|vodka|whisk(e)?y|rum|liqueur|spirit|mixer|water|cola|lemonade|juice|smoothie|squash|energy drink|soft drink)\b/i, "bottle"],
  [/\b(crisps|nuts|popcorn)\b/i, "packet"],
  [/\b(peanut butter|pickle)\b/i, "jar"],
  [/\b(rice|pasta|spaghetti|couscous|flour|sugar|peanuts|dried fruit)\b/i, "packet"],
];
const FOOD = new Set(["Food and drink", "Food and drink establishments"]);

/** Household, health, services and transport items whose sub-group plate would be the wrong object. */
const ITEM_BY_NAME: [RegExp, BasketType][] = [
  [/\b(dish ?washer|fridge|freezer|cooker)\b/i, "whitegoods"],
  [/\badult bed\b/i, "bed"],
  [/\b(table|desk)\b(?! lamp)/i, "table"],
  [/\b(settee|sofa|armchair)\b/i, "sofa"],
  [/\bhigh chair\b/i, "chair"],
  [/\b(lamp|photo frame|mirror|vase)\b/i, "lamp"],
  [/\b(scissors|manicure)\b/i, "salon"],
  [/\bhelmet\b/i, "helmet"],
  [/\b(tyre|exhaust|mot|car (repairs|service))\b/i, "garage"],
  [/\b(car wash|window cleaning|domestic cleaner|carpet cleaner)\b/i, "cleaning"],
  [/\boil\b/i, "fuel"],
  [/\b(nursing home|residential home|home care)\b/i, "bed"],
  [/\b(minicab|car park|fare)\b/i, "ticket"],
  [/\b(driving lesson|removal van)\b/i, "car"],
  [/\bcatering\b/i, "meal"],
];

export function typeFor(group: string, subgroup: string, label = ""): BasketType {
  const rules = FOOD.has(group) ? FOOD_BY_NAME : ITEM_BY_NAME;
  for (const [re, type] of rules) if (re.test(label)) return type;
  return TYPE_FOR[`${group}|${subgroup}`] ?? TYPE_FOR[subgroup] ?? "packet";
}

const FEATURED = new Map<string, string>(BASKET_ITEMS.map((i) => [i.slug, i.label]));

function field(notes: string, key: string): string | null {
  const m = notes.match(new RegExp(`(?:^|;\\s*)${key}=([^;]+)`));
  return m?.[1]?.trim() ?? null;
}

export function itemSlug(row: Observation): string | null {
  return row.dimensions?.category || field(row.notes ?? "", "category");
}

/** One entry per item in the rows, featured first (in BASKET_ITEMS order), then A–Z. */
export function buildCatalogue(rows: Observation[]): CatalogueItem[] {
  const out = new Map<string, CatalogueItem>();
  for (const r of rows) {
    const slug = itemSlug(r);
    if (!slug || out.has(slug)) continue;
    const notes = r.notes ?? "";
    const size = field(notes, "size");
    const group = field(notes, "category1") ?? "Food and drink";
    const subgroup = field(notes, "category2") ?? "";
    const featured = FEATURED.has(slug);
    const label = FEATURED.get(slug) ?? field(notes, "item") ?? slug;
    out.set(slug, {
      slug,
      label,
      size: size && size !== "as priced" && size !== "one" && size !== "each" ? size : null,
      group,
      subgroup,
      featured,
      plate: featured
        ? `/brand/plates/b-${slug.replace("-sliced-bread", "-bread")}.png`
        : `/brand/plates/b-type-${typeFor(group, subgroup, label)}.png`,
    });
  }
  const order = new Map(BASKET_ITEMS.map((i, n) => [i.slug as string, n]));
  return [...out.values()].sort((a, b) => {
    const fa = order.get(a.slug);
    const fb = order.get(b.slug);
    if (fa != null || fb != null) return (fa ?? 99) - (fb ?? 99);
    return a.label.localeCompare(b.label);
  });
}
