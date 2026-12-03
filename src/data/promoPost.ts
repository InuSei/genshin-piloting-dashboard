// src/data/promoPost.ts
//
// Builds the Discord promo text for the admin "Promo Post" tab.
// Pure text in, text out; nothing here touches the live catalog.
import type { Catalog, CatalogPrice } from "./catalog";

export type PromoLineKind = "bullet" | "small" | "note" | "text";
export type PromoBullet = "emoji" | "•" | "▸";
export type PromoPricing = "item" | "bundle" | "each";

export interface PromoLine {
  kind: PromoLineKind;
  text: string;
  showPrice: boolean;
  price: CatalogPrice;
  priceNote: string;
  catalogId?: string;
}

export interface PromoSection {
  title: string;
  bullet: PromoBullet;
  pricing: PromoPricing;
  price: CatalogPrice;
  showOldPrice: boolean;
  oldPrice: CatalogPrice;
  priceNote: string;
  lines: PromoLine[];
}

export interface PromoDraft {
  title: string;
  intro: string;
  promoLine: string;
  sections: PromoSection[];
}

export interface PromoSettings {
  bulletEmoji: string;
  noteEmoji: string;
  promoEmoji: string;
  footer: string;
}

export interface PromoOption {
  id: string;
  path: string;
  name: string;
  price: CatalogPrice;
  isQuantity: boolean;
}

// Counted in UTF-16 units: fancy letters count double, so this never undercounts.
export const DISCORD_LIMIT = 2000;

export const EMPTY_DRAFT: PromoDraft = { title: "", intro: "", promoLine: "", sections: [] };

// Escapes are invisible spacing characters Discord keeps.
export const DEFAULT_SETTINGS: PromoSettings = {
  bulletEmoji: "<:z8:1528447261695279124>",
  noteEmoji: "<:z4:1534215217204953199>",
  promoEmoji: "<:z5:1534215178206318834>",
  footer: [
    "ㅤㅤReady to order?",
    "ㅤㅤㅤㅤ⁠◟⭑﹒: <#1511360673299304489>   ♡ ︎",
    "",
    "-# <:z12:1512663333986369657>   || <@&1511400921551077546> <@&1520318596511699104>  ||",
  ].join("\n"),
};

export const newLine = (kind: PromoLineKind): PromoLine => ({
  kind,
  text: "",
  showPrice: false,
  price: { php: 0, usd: 0 },
  priceNote: "",
});

export const newSection = (): PromoSection => ({
  title: "",
  bullet: "emoji",
  pricing: "item",
  price: { php: 0, usd: 0 },
  showOldPrice: false,
  oldPrice: { php: 0, usd: 0 },
  priceNote: "",
  lines: [],
});

export const lineFromOption = (option: PromoOption): PromoLine => ({
  kind: "bullet",
  text: option.name,
  showPrice: true,
  price: { ...option.price },
  priceNote: option.isQuantity ? "each" : "",
  catalogId: option.id,
});

// Mathematical bold letters and digits; everything else stays as typed.
export function fancyBold(text: string): string {
  return text.replace(/[A-Za-z0-9]/g, (c) => {
    const code = c.charCodeAt(0);
    if (c <= "9") return String.fromCodePoint(0x1d7ce + code - 48);
    return String.fromCodePoint(c <= "Z" ? 0x1d400 + code - 65 : 0x1d41a + code - 97);
  });
}

// Uppercase fancy bold, leaving emoji codes and "(New Stages)" style notes readable.
export function fancyTitle(text: string): string {
  return text
    .trim()
    .split(/(\([^)]*\)|<[^>]*>)/)
    .map((part, i) => (i % 2 === 1 ? part : fancyBold(part.toUpperCase())))
    .join("");
}

export function roman(n: number): string {
  let rest = n;
  let out = "";
  for (const [value, digits] of [[50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]] as const) {
    while (rest >= value) {
      out += digits;
      rest -= value;
    }
  }
  return out;
}

const cents = (n: number) => Math.round(n * 100) / 100;

// A missing (0) currency is left out of the post; listPromoWarnings reports it.
export function formatPromoPrice(price: CatalogPrice): string {
  const php = price.php.toLocaleString("en-PH", {
    minimumFractionDigits: Number.isInteger(price.php) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return [price.php > 0 && `₱${php}`, price.usd > 0 && `$${price.usd.toFixed(2)}`].filter(Boolean).join(" / ");
}

export function buildPromoOptions(catalog: Catalog): PromoOption[] {
  const services = catalog.categories.flatMap((c) =>
    c.services.flatMap((s) =>
      s.groups.flatMap((g) =>
        g.items.map((i) => ({ id: i.id, path: `${c.label} › ${s.name} › ${g.name}`, name: i.name, price: i.price, isQuantity: !!i.isQuantity }))
      )
    )
  );
  const areas = catalog.regions.flatMap((r) => [
    ...(r.bundlePrice ? [{ id: `region__${r.id}`, path: "Exploration › Full region", name: r.name, price: r.bundlePrice, isQuantity: false }] : []),
    ...r.subAreas.map((a) => ({
      id: `${r.id}__${a.id}`,
      path: `Exploration › ${r.name} (100%)`,
      name: a.name,
      price: { php: cents(a.pricePerPct.php * 100), usd: cents(a.pricePerPct.usd * 100) },
      isQuantity: false,
    })),
  ]);
  return [...services, ...areas];
}

// Section lines that print their own price.
const printsPrice = (section: PromoSection, line: PromoLine) =>
  section.pricing !== "each" && (line.kind === "bullet" || line.kind === "small") && line.showPrice;

const withNote = (price: string, note: string) => [price, note.trim()].filter(Boolean).join(" ");

function formatHeader(section: PromoSection, number: number): string {
  const title = `${fancyBold(roman(number))}. ${fancyTitle(section.title)}`;
  if (section.pricing === "item") return title;
  const price = withNote(formatPromoPrice(section.price), section.priceNote);
  if (section.pricing === "each") return price ? `${title} — ${price} each` : title;
  const oldPrice = section.showOldPrice ? formatPromoPrice(section.oldPrice) : "";
  if (oldPrice) return `${title} — ~~${oldPrice}~~${price ? `\n— Discounted Price: ${price}` : ""}`;
  return price ? `${title} — ${price}` : title;
}

function formatLine(section: PromoSection, line: PromoLine, settings: PromoSettings): string {
  const text = line.text.trim();
  if (line.kind === "text") return text;
  if (line.kind === "note") return ["-#", settings.noteEmoji.trim(), text].filter(Boolean).join(" ");
  const price = printsPrice(section, line) ? withNote(formatPromoPrice(line.price), line.priceNote) : "";
  const bullet = line.kind === "small" ? "-# •" : section.bullet === "emoji" ? settings.bulletEmoji.trim() || "•" : section.bullet;
  return `${bullet} ${text}${price ? ` — ${price}` : ""}`;
}

// Blank sections and lines are skipped, so numbering never has gaps.
const usedLines = (section: PromoSection) => section.lines.filter((l) => l.text.trim());
const usedSections = (draft: PromoDraft) => draft.sections.filter((s) => s.title.trim() || usedLines(s).length > 0);

function formatSection(section: PromoSection, number: number, settings: PromoSettings): string {
  const out = [formatHeader(section, number)];
  let wasItem = false;
  for (const line of usedLines(section)) {
    const isItem = line.kind === "bullet" || line.kind === "small";
    if (isItem !== wasItem) out.push("");
    wasItem = isItem;
    out.push(formatLine(section, line, settings));
  }
  return out.join("\n");
}

export function buildPromoPost(draft: PromoDraft, settings: PromoSettings): string {
  const opening = [fancyTitle(draft.title), draft.intro.trim()].filter(Boolean).join(" ");
  const promo = draft.promoLine.trim() && ["-#", settings.promoEmoji.trim(), draft.promoLine.trim()].filter(Boolean).join(" ");
  return [
    opening,
    promo,
    ...usedSections(draft).map((s, i) => formatSection(s, i + 1, settings)),
    // trimEnd only: the footer may start with spacing characters on purpose
    settings.footer.trimEnd(),
  ]
    .filter(Boolean)
    .join("\n\n");
}

// Total of the section's priced lines, including prices hidden from the post.
export function sectionItemsTotal(section: PromoSection): CatalogPrice {
  const items = usedLines(section).filter((l) => l.kind === "bullet" || l.kind === "small");
  return {
    php: cents(items.reduce((n, l) => n + l.price.php, 0)),
    usd: cents(items.reduce((n, l) => n + l.price.usd, 0)),
  };
}

export function listPromoWarnings(draft: PromoDraft, options: PromoOption[], postLength: number): string[] {
  const warnings: string[] = [];
  const byId = new Map(options.map((o) => [o.id, o]));

  const checkBoth = (price: CatalogPrice, where: string) => {
    if (price.php === 0 && price.usd === 0) warnings.push(`${where} has no price.`);
    else if (price.php === 0) warnings.push(`${where} has no ₱ price.`);
    else if (price.usd === 0) warnings.push(`${where} has no $ price.`);
  };
  const checkLower = (price: CatalogPrice, than: CatalogPrice, message: (a: string, b: string) => string) => {
    if (price.php > 0 && than.php > 0 && price.php >= than.php) warnings.push(message(formatPromoPrice({ php: price.php, usd: 0 }), formatPromoPrice({ php: than.php, usd: 0 })));
    if (price.usd > 0 && than.usd > 0 && price.usd >= than.usd) warnings.push(message(formatPromoPrice({ php: 0, usd: price.usd }), formatPromoPrice({ php: 0, usd: than.usd })));
  };

  usedSections(draft).forEach((section, i) => {
    const name = section.title.trim() || `Section ${i + 1}`;
    if (section.pricing !== "item") checkBoth(section.price, name);
    if (section.pricing === "bundle") {
      checkLower(section.price, sectionItemsTotal(section), (a, b) => `${name}: bundle ${a} isn't cheaper than its items (${b}).`);
      if (section.showOldPrice) {
        checkBoth(section.oldPrice, `${name} old price`);
        checkLower(section.price, section.oldPrice, (a, b) => `${name}: discounted ${a} isn't lower than the old price (${b}).`);
      }
    }
    for (const line of usedLines(section)) {
      const isItem = line.kind === "bullet" || line.kind === "small";
      if (!isItem) continue;
      const prints = printsPrice(section, line);
      if (prints) checkBoth(line.price, line.text.trim());
      if (!line.catalogId || (!prints && section.pricing !== "each")) continue;
      const option = byId.get(line.catalogId);
      const shown = section.pricing === "each" ? section.price : line.price;
      if (!option) warnings.push(`${line.text.trim()} is no longer on the pricelist.`);
      else if (option.price.php !== shown.php || option.price.usd !== shown.usd)
        warnings.push(`${line.text.trim()} differs from the pricelist (${formatPromoPrice(option.price) || "no price"}).`);
    }
  });
  if (postLength > DISCORD_LIMIT) warnings.push(`The post is ${postLength - DISCORD_LIMIT} over Discord's ${DISCORD_LIMIT}-character limit.`);
  return warnings;
}
