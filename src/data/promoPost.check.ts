// Self-check for the promo post text. Run: node src/data/promoPost.check.ts
import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS, buildPromoOptions, buildPromoPost, fancyTitle, lineFromOption, listPromoWarnings, newLine, newSection, roman,
  sectionItemsTotal, type PromoDraft, type PromoOption,
} from "./promoPost.ts";

assert.equal(fancyTitle("7.1 Edge of Survival (New Stages)"), "𝟕.𝟏 𝐄𝐃𝐆𝐄 𝐎𝐅 𝐒𝐔𝐑𝐕𝐈𝐕𝐀𝐋 (New Stages)");
assert.deepEqual([1, 4, 6, 9, 14, 40].map(roman), ["i", "iv", "vi", "ix", "xiv", "xl"]);

const option = (id: string, name: string, php: number, usd: number): PromoOption => ({ id, name, path: "", price: { php, usd }, isQuantity: false });
const options = [option("a3", "Act III", 150, 2.45), option("a4", "Act IV", 200, 3.3)];
const priced = (text: string, php: number, usd: number, priceNote = "") => ({ ...newLine("bullet"), text, showPrice: true, price: { php, usd }, priceNote });

const draft: PromoDraft = {
  title: "7.1 “Rekviem”",
  intro: "is finally available!",
  promoLine: "10% OFF",
  sections: [
    { ...newSection(), title: "Archon Quest Bundle", pricing: "bundle", price: { php: 350, usd: 6 }, lines: [{ ...newLine("note"), text: "Free 5*" }, ...options.map(lineFromOption)] },
    newSection(), // blank: skipped without leaving a gap in the numbering
    { ...newSection(), title: "Edge (New)", pricing: "each", price: { php: 150, usd: 2.45 }, bullet: "•", lines: [priced("Fiery", 1, 1)] },
    {
      ...newSection(), title: "Package", pricing: "bundle", price: { php: 1000, usd: 19 }, showOldPrice: true, oldPrice: { php: 1345, usd: 27 }, bullet: "▸",
      lines: [{ ...newLine("bullet"), text: "World Quests" }, { ...newLine("small"), text: "Finch" }, { ...newLine("text"), text: "Prices may vary" }],
    },
    { ...newSection(), title: "Solo", bullet: "•", lines: [priced("Wingspan Peak", 400, 6.5, "(420 GC)"), priced("Main", 280, 0)] },
  ],
};
const z8 = DEFAULT_SETTINGS.bulletEmoji;
const post = buildPromoPost(draft, { ...DEFAULT_SETTINGS, footer: "ㅤEND\n" });
assert.equal(
  post,
  `𝟕.𝟏 “𝐑𝐄𝐊𝐕𝐈𝐄𝐌” is finally available!

-# ${DEFAULT_SETTINGS.promoEmoji} 10% OFF

𝐢. 𝐀𝐑𝐂𝐇𝐎𝐍 𝐐𝐔𝐄𝐒𝐓 𝐁𝐔𝐍𝐃𝐋𝐄 — ₱350 / $6.00
-# ${DEFAULT_SETTINGS.noteEmoji} Free 5*

${z8} Act III — ₱150 / $2.45
${z8} Act IV — ₱200 / $3.30

𝐢𝐢. 𝐄𝐃𝐆𝐄 (New) — ₱150 / $2.45 each

• Fiery

𝐢𝐢𝐢. 𝐏𝐀𝐂𝐊𝐀𝐆𝐄 — ~~₱1,345 / $27.00~~
— Discounted Price: ₱1,000 / $19.00

▸ World Quests
-# • Finch

Prices may vary

𝐢𝐯. 𝐒𝐎𝐋𝐎

• Wingspan Peak — ₱400 / $6.50 (420 GC)
• Main — ₱280

ㅤEND`
);

// The real 7.1 bundle: same total in pesos, dearer in dollars. Plus the missing $ on Main.
assert.deepEqual(sectionItemsTotal(draft.sections[0]), { php: 350, usd: 5.75 });
assert.deepEqual(listPromoWarnings(draft, options, 2001), [
  "Archon Quest Bundle: bundle ₱350 isn't cheaper than its items (₱350).",
  "Archon Quest Bundle: bundle $6.00 isn't cheaper than its items ($5.75).",
  "Main has no $ price.",
  "The post is 1 over Discord's 2000-character limit.",
]);

// Pricelist differences: changed price, changed "each" price, removed item.
const solo = (section: Partial<typeof draft.sections[0]>): PromoDraft => ({ ...draft, sections: [{ ...newSection(), title: "S", ...section }] });
assert.match(listPromoWarnings(solo({ lines: [{ ...lineFromOption(options[1]), price: { php: 250, usd: 3.3 } }] }), options, 0)[0], /Act IV differs from the pricelist \(₱200 \/ \$3\.30\)/);
assert.match(listPromoWarnings(solo({ pricing: "each", price: { php: 1, usd: 1 }, lines: [lineFromOption(options[0])] }), options, 0)[0], /Act III differs/);
assert.match(listPromoWarnings(solo({ lines: [lineFromOption(options[0])] }), [], 0)[0], /no longer on the pricelist/);

// Areas are sold at 100 × the per-1% rate, without float noise.
const areas = buildPromoOptions({
  schemaVersion: 3, game: "genshin", categories: [], primoResourceRates: {},
  regions: [{ id: "sne", name: "Snezhnaya", tag: "", bundlePrice: { php: 1345, usd: 27 }, subAreas: [{ id: "peak", name: "Peak", pricePerPct: { php: 5.5, usd: 0.089 } }] }],
});
assert.deepEqual(areas.map((a) => [a.id, a.price]), [["region__sne", { php: 1345, usd: 27 }], ["sne__peak", { php: 550, usd: 8.9 }]]);

console.log("promo post checks passed");
