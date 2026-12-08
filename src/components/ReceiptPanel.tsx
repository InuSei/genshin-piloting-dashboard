import { useRef, useState } from "react";
import {
  EXPLORATION_REGIONS,
  isBillableProgress,
} from "../data/explorationRegions";
import { useStoredState } from "../useStoredState";

const PAYPAL_USD_TO_PHP = 60.75;

function formatPHP(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatUSD(amount: number): string {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getPhp(price: any): number { return typeof price === "object" ? price.php : price; }
function getUsd(price: any): number { return typeof price === "object" ? price.usd : price / PAYPAL_USD_TO_PHP; }
function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function normalizeReceiptItems<T extends { price: any }>(items: T[]): T[] {
  return items.map((item) => ({
    ...item,
    price: {
      php: roundCurrency(getPhp(item.price)),
      usd: roundCurrency(getUsd(item.price)),
    },
  }));
}

const RUSH_MIN = 10;
const RUSH_MAX = 70;

// Empty or out-of-range input means no rush fee.
export function rushPercent(raw: string): number {
  const pct = Number(raw);
  return raw.trim() !== "" && pct >= RUSH_MIN && pct <= RUSH_MAX ? pct : 0;
}

export function calculateReceiptTotals(items: any[], isFirstTimeClient: boolean, rushPct = 0) {
  const subtotalPhp = roundCurrency(items.reduce((sum, item) => sum + getPhp(item.price), 0));
  const subtotalUsd = roundCurrency(items.reduce((sum, item) => sum + getUsd(item.price), 0));
  const discountPhp = isFirstTimeClient ? roundCurrency(subtotalPhp * 0.10) : 0;
  const discountUsd = isFirstTimeClient ? roundCurrency(subtotalUsd * 0.10) : 0;
  // Rush fee is a percentage of the order total after any discount.
  const rushFeePhp = roundCurrency((subtotalPhp - discountPhp) * rushPct / 100);
  const rushFeeUsd = roundCurrency((subtotalUsd - discountUsd) * rushPct / 100);

  return {
    subtotalPhp,
    subtotalUsd,
    discountPhp,
    discountUsd,
    rushFeePhp,
    rushFeeUsd,
    totalPhp: roundCurrency(subtotalPhp - discountPhp + rushFeePhp),
    totalUsd: roundCurrency(subtotalUsd - discountUsd + rushFeeUsd),
  };
}

// Phones stack the receipt under a long list; this keeps the running total in view.
export function MobileTotalBar({ items, isFirstTimeClient, rushFee }: { items: any[]; isFirstTimeClient: boolean; rushFee: string }) {
  if (items.length === 0) return null;
  const { totalPhp, totalUsd } = calculateReceiptTotals(normalizeReceiptItems(items), isFirstTimeClient, rushPercent(rushFee));
  return (
    <a
      href="#receipt"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 flex items-center justify-between gap-3 px-5 py-3"
      style={{ background: "rgba(13, 20, 32, 0.96)", borderTop: "1px solid rgba(77, 122, 153, 0.35)", color: "#eef3f6" }}
    >
      <span className="text-[13px] font-semibold">
        {items.length} item{items.length !== 1 ? "s" : ""} ·{" "}
        <span className="font-mono font-bold">{formatPHP(totalPhp)} / {formatUSD(totalUsd)}</span>
      </span>
      <span className="text-[12px] font-bold" style={{ color: "#8fb8d1" }}>View receipt ↓</span>
    </a>
  );
}

export function ReceiptPanel({
  clientName,
  onClientNameChange,
  items,
  onClearAll,
  onRemoveItem,
  isFirstTimeClient,
  onToggleFirstTimeClient,
  rushFee,
  onRushFeeChange,
  explorationSelections,
  banner = "/hero-banner.webp",
}: {
  clientName: string;
  onClientNameChange: (name: string) => void;
  items: any[];
  onClearAll: () => void;
  onRemoveItem: (id: string) => void;
  isFirstTimeClient: boolean;
  onToggleFirstTimeClient: (val: boolean) => void;
  rushFee: string;
  onRushFeeChange: (val: string) => void;
  explorationSelections: Record<string, number>;
  banner?: string;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const [currency, setCurrency] = useStoredState<"PHP" | "USD">("zb-currency", "PHP");

  const normalizedItems = normalizeReceiptItems(items);
  const rushPct = rushPercent(rushFee);
  const rushInvalid = rushFee.trim() !== "" && rushPct === 0;
  const {
    subtotalPhp,
    subtotalUsd,
    discountPhp,
    discountUsd,
    rushFeePhp,
    rushFeeUsd,
    totalPhp,
    totalUsd,
  } = calculateReceiptTotals(normalizedItems, isFirstTimeClient, rushPct);

  const handleExport = async () => {
    if (items.length === 0) return;
    setIsExporting(true);
    setExportFailed(false);
    try {
      await exportReceiptAsPNG(
        clientName || "Client",
        normalizedItems,
        subtotalPhp,
        subtotalUsd,
        discountPhp,
        discountUsd,
        totalPhp,
        totalUsd,
        isFirstTimeClient,
        rushPct,
        rushFeePhp,
        rushFeeUsd,
        new Date().toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" }),
        currency,
        explorationSelections,
        banner
      );
    } catch (err) {
      console.error("Export failed", err);
      setExportFailed(true);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <aside className="flex flex-col h-full bg-white" style={{ borderLeft: "1px solid #e2eaef" }}>
      <div className="px-5 py-4 border-b" style={{ borderColor: "#e2eaef" }}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-sans text-[14px] font-bold tracking-wide" style={{ color: "#3c4d59" }}>Live Receipt</h3>
            <p className="font-mono text-[10px] mt-0.5" style={{ color: "#56697a" }}>
              {items.length === 0 ? "No services selected" : `${items.length} service${items.length !== 1 ? "s" : ""} added`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg p-0.5" style={{ background: "#eef3f6" }}>
              <button
                onClick={() => setCurrency("PHP")}
                aria-pressed={currency === "PHP"}
                className="px-2.5 min-h-6 min-w-9 rounded-md text-[10px] font-bold transition-all"
                style={currency === "PHP" ? { background: "#fff", color: "#17222c", boxShadow: "0 1px 2px rgba(0,0,0,0.08)" } : { color: "#627789" }}
              >
                PHP
              </button>
              <button
                onClick={() => setCurrency("USD")}
                aria-pressed={currency === "USD"}
                className="px-2.5 min-h-6 min-w-9 rounded-md text-[10px] font-bold transition-all"
                style={currency === "USD" ? { background: "#fff", color: "#17222c", boxShadow: "0 1px 2px rgba(0,0,0,0.08)" } : { color: "#627789" }}
              >
                USD
              </button>
            </div>
            {items.length > 0 && (
              <button
                onClick={() => {
                  if (confirm("Clear the whole receipt and client name? This can't be undone.")) onClearAll();
                }}
                className="flex items-center justify-center px-2.5 h-7 rounded-lg transition-all duration-150 text-[11px] font-bold"
                style={{ color: "#56697a" }}
                title="Clear All"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <input
          type="text"
          placeholder="Client Name"
          aria-label="Client name"
          value={clientName}
          onChange={(e) => onClientNameChange(e.target.value)}
          className="w-full px-4 py-2.5 rounded-lg transition-all duration-200 focus:outline focus:outline-2 focus:outline-[#4d7a99] text-[13px] font-sans"
          style={{ background: "#eef3f6", border: "1px solid #e2eaef", color: "#3c4d59" }}
        />
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-3" ref={receiptRef}>
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 py-10">
            <p className="font-sans text-[13px] text-center" style={{ color: "#56697a" }}>
              Select services from the left to build your receipt
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            {groupByCategory(normalizedItems).map(({ categoryLabel, services }) => (
              <div key={categoryLabel} className="mb-4">
                <p className="mb-2 font-sans text-[9px] font-bold uppercase tracking-widest" style={{ color: "#627789" }}>{categoryLabel}</p>
                {services.map((item, idx) => (
                  <LineItem key={`${item.id}-${idx}`} item={item} currency={currency} onRemove={() => onRemoveItem(item.id)} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="px-5 pb-5 pt-3" style={{ background: "#eef3f6", borderTop: "1px solid #e2eaef" }}>
        <div className="flex items-center justify-between p-3.5 rounded-xl mb-3" style={{ background: "rgba(77,122,153,0.06)", border: "1px solid rgba(77,122,153,0.18)" }}>
          <div>
            <h4 className="font-bold text-[13px] tracking-tight" style={{ color: "#17222c" }}>First-Time Client</h4>
            <p className="text-[11px] mt-0.5 font-medium" style={{ color: "#4d7a99" }}>Applies a 10% global discount</p>
          </div>
          <button
            onClick={() => onToggleFirstTimeClient(!isFirstTimeClient)}
            role="switch"
            aria-checked={isFirstTimeClient}
            aria-label="First-time client 10% discount"
            className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4d7a99] focus-visible:ring-offset-2"
            style={{ background: isFirstTimeClient ? "#4d7a99" : "#cfdce4" }}
          >
            <span
              className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out"
              style={{ transform: isFirstTimeClient ? "translateX(20px)" : "translateX(0)" }}
            />
          </button>
        </div>

        <div className="p-3.5 rounded-xl mb-3" style={{ background: "rgba(77,122,153,0.06)", border: `1px solid ${rushInvalid ? "#b3303f" : "rgba(77,122,153,0.18)"}` }}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <label htmlFor="rush-fee" className="font-bold text-[13px] tracking-tight" style={{ color: "#17222c" }}>Rush Fee</label>
              <p className="text-[11px] mt-0.5 font-medium" style={{ color: "#4d7a99" }}>{RUSH_MIN}–{RUSH_MAX}% of the order total</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <input
                id="rush-fee"
                type="number"
                inputMode="decimal"
                min={RUSH_MIN}
                max={RUSH_MAX}
                placeholder="0"
                value={rushFee}
                onChange={(e) => onRushFeeChange(e.target.value)}
                onBlur={() => {
                  if (rushInvalid) onRushFeeChange(String(Math.min(RUSH_MAX, Math.max(RUSH_MIN, Number(rushFee) || RUSH_MIN))));
                }}
                aria-invalid={rushInvalid}
                aria-describedby={rushInvalid ? "rush-fee-error" : undefined}
                className="w-16 px-2 py-1.5 rounded-lg text-right font-mono text-[13px] focus:outline focus:outline-2 focus:outline-[#4d7a99]"
                style={{ background: "#fff", border: "1px solid #e2eaef", color: "#3c4d59" }}
              />
              <span className="font-mono text-[13px] font-bold" style={{ color: "#56697a" }}>%</span>
            </div>
          </div>
          {rushInvalid && (
            <p id="rush-fee-error" role="alert" className="mt-1.5 text-[11px] font-semibold" style={{ color: "#b3303f" }}>
              Must be between {RUSH_MIN}% and {RUSH_MAX}%
            </p>
          )}
        </div>

        <div className="rounded-xl p-4 mb-4 bg-white flex flex-col" style={{ border: "1px solid #e2eaef" }}>
          {(isFirstTimeClient || rushPct > 0) && (
            <div className="flex flex-col gap-1.5 mb-3 pb-3 border-b" style={{ borderColor: "#e2eaef" }}>
              <div className="flex justify-between items-center font-sans text-[12px] font-bold" style={{ color: "#56697a" }}>
                <span>Subtotal</span>
                <span className="font-mono">{currency === "PHP" ? formatPHP(subtotalPhp) : formatUSD(subtotalUsd)}</span>
              </div>
              {isFirstTimeClient && (
                <div className="flex justify-between items-center font-sans text-[12px] font-bold text-emerald-600">
                  <span>10% Discount</span>
                  <span className="font-mono">-{currency === "PHP" ? formatPHP(discountPhp) : formatUSD(discountUsd)}</span>
                </div>
              )}
              {rushPct > 0 && (
                <div className="flex justify-between items-center font-sans text-[12px] font-bold" style={{ color: "#b3303f" }}>
                  <span>{rushPct}% Rush Fee</span>
                  <span className="font-mono">+{currency === "PHP" ? formatPHP(rushFeePhp) : formatUSD(rushFeeUsd)}</span>
                </div>
              )}
            </div>
          )}
          <p className="font-sans text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: "#56697a" }}>Grand Total</p>
          <div className="font-mono text-[26px] font-bold leading-tight" style={{ color: "#17222c" }}>
            {currency === "PHP" ? formatPHP(totalPhp) : formatUSD(totalUsd)}
          </div>
          <div className="flex items-center gap-1.5 mt-1 font-mono text-[13px]" style={{ color: "#56697a" }}>
            ≈ <span className="font-semibold" style={{ color: "#3c4d59" }}>{currency === "PHP" ? formatUSD(totalUsd) : formatPHP(totalPhp)}</span>
            <span className="text-[10px]">{currency === "PHP" ? "USD" : "PHP"}</span>
          </div>
        </div>

        <button
          onClick={handleExport}
          disabled={items.length === 0 || isExporting}
          className="w-full flex items-center justify-center py-3.5 rounded-xl transition-all duration-200 disabled:opacity-50 text-white font-sans text-[14px] font-semibold"
          style={items.length > 0
            ? { background: "linear-gradient(135deg, #4d7a99, #6a94ad)", boxShadow: "0 4px 14px rgba(77, 122, 153, 0.3)" }
            : { background: "#e2eaef", color: "#627789", cursor: "not-allowed", boxShadow: "none" }}
        >
          {isExporting ? "Generating…" : `Export ${currency} Receipt`}
        </button>
        {exportFailed && (
          <p role="alert" className="mt-2 text-center font-sans text-[12px] font-semibold" style={{ color: "#b3303f" }}>
            Couldn't create the receipt image. Please try again.
          </p>
        )}
      </div>
    </aside>
  );
}

function LineItem({ item, currency, onRemove }: { item: any; currency: "PHP" | "USD"; onRemove: () => void }) {
  const itemPhp = getPhp(item.price);
  const itemUsd = getUsd(item.price);
  const displayPrice = currency === "PHP"
    ? `₱${itemPhp.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `$${itemUsd.toFixed(2)}`;

  return (
    <div className="flex items-start justify-between gap-2 py-2 group border-b border-transparent transition-colors" style={{ borderBottomColor: "transparent" }}>
      <div className="flex-1 min-w-0">
        <p className="truncate font-sans text-[12px] font-semibold" style={{ color: "#3c4d59" }}>{item.name}</p>
        <p className="font-mono text-[10px] mt-0.5" style={{ color: "#56697a" }}>{item.detail}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0 mt-0.5">
        <span className="font-mono text-[12px] font-bold" style={{ color: "#4d7a99" }}>{displayPrice}</span>
        <button
          onClick={onRemove}
          className="[@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-150 px-3 h-8 [@media(hover:hover)]:px-1.5 [@media(hover:hover)]:h-5 rounded flex items-center justify-center text-[10px] font-bold"
          style={{ color: "#627789" }}
        >
          Remove
        </button>
      </div>
    </div>
  );
}

function groupByCategory(items: any[]) {
  const map = new Map<string, any[]>();
  for (const item of items) {
    if (!map.has(item.categoryLabel)) map.set(item.categoryLabel, []);
    map.get(item.categoryLabel)!.push(item);
  }
  return Array.from(map.entries()).map(([categoryLabel, services]) => ({ categoryLabel, services }));
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function getReceiptExplorationRegions(
  items: any[],
  explorationSelections: Record<string, number>
) {
  return EXPLORATION_REGIONS.flatMap((region) => {
    const bundleItem = items.find((item) => item.id === `exploration_bundle__${region.id}`);
    const areaItems = region.subAreas.flatMap((subArea) => {
      const id = `${region.id}__${subArea.id}`;
      const item = items.find((candidate) => candidate.id === id);
      const progress = explorationSelections[id] ?? -1;
      return item && isBillableProgress(progress) ? [{ subArea, item, progress }] : [];
    });
    const compassItem = items.find((item) => item.id === `compass_${region.id}`);
    if (!bundleItem && areaItems.length === 0 && !compassItem) return [];

    return [{ region, bundleItem, areaItems, compassItem }];
  });
}

async function exportReceiptAsPNG(
  clientName: string,
  items: any[],
  subtotalPhp: number,
  subtotalUsd: number,
  discountPhp: number,
  discountUsd: number,
  totalPhp: number,
  totalUsd: number,
  isFirstTimeClient: boolean,
  rushPct: number,
  rushFeePhp: number,
  rushFeeUsd: number,
  dateStr: string,
  currency: "PHP" | "USD",
  explorationSelections: Record<string, number>,
  banner: string
) {
  const bannerImg = await loadImage(banner).catch(() => null);

  const CANVAS_W = 600;
  const CARD_W = 520;
  const CARD_X = (CANVAS_W - CARD_W) / 2;
  const CARD_Y = 40;
  const BANNER_H = bannerImg ? (bannerImg.height / bannerImg.width) * CARD_W : 0;
  const PADDING = 32;
  const LINE_H = 38;
  const SECTION_GAP = 24;

  const standardItems = items.filter((item) => !item.id.includes("__") && !item.id.startsWith("compass_"));
  const explorationRegions = getReceiptExplorationRegions(items, explorationSelections);
  const headerH = bannerImg ? BANNER_H + PADDING : PADDING * 2;

  const FOOTER_BOTTOM_PAD = 24;

  // Must mirror the drawing code below step for step; the check at the end warns if they drift.
  let cardH = headerH + 40 + SECTION_GAP;
  if (standardItems.length > 0) cardH += 12 + 24 + standardItems.length * LINE_H;

  if (explorationRegions.length > 0) cardH += (standardItems.length > 0 ? 10 : 0) + 24;
  for (const { bundleItem, areaItems, compassItem } of explorationRegions) {
    cardH += 24 + 22;
    cardH += (bundleItem ? 1 : areaItems.length) * 20;
    if (compassItem) cardH += 20;
    cardH += 34;
  }

  const money = (php: number, usd: number) => currency === "PHP"
    ? `₱${php.toLocaleString("en-PH", { minimumFractionDigits: 2 })}`
    : `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  const breakdown: { label: string; value: string; color: string }[] = [];
  if (isFirstTimeClient) breakdown.push({ label: "10% Discount", value: `-${money(discountPhp, discountUsd)}`, color: "#10b981" });
  if (rushPct > 0) breakdown.push({ label: `${rushPct}% Rush Fee`, value: `+${money(rushFeePhp, rushFeeUsd)}`, color: "#b3303f" });
  if (breakdown.length > 0) breakdown.unshift({ label: "Subtotal", value: money(subtotalPhp, subtotalUsd), color: "#5c7284" });
  const breakdownH = breakdown.length * 20;
  const boxHeight = 64 + breakdownH;
  cardH += SECTION_GAP + boxHeight + SECTION_GAP + 10 + 16 + FOOTER_BOTTOM_PAD;

  const CANVAS_H = cardH + (CARD_Y * 2);
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W * 2;
  canvas.height = CANVAS_H * 2;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);

  ctx.fillStyle = "#0d1420";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#f8fafc";
  roundRect(ctx, CARD_X, CARD_Y, CARD_W, cardH, 16);
  ctx.fill();
  ctx.shadowColor = "transparent";

  let currentY = CARD_Y;

  if (bannerImg) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(CARD_X + 16, CARD_Y);
    ctx.lineTo(CARD_X + CARD_W - 16, CARD_Y);
    ctx.quadraticCurveTo(CARD_X + CARD_W, CARD_Y, CARD_X + CARD_W, CARD_Y + 16);
    ctx.lineTo(CARD_X + CARD_W, CARD_Y + BANNER_H);
    ctx.lineTo(CARD_X, CARD_Y + BANNER_H);
    ctx.lineTo(CARD_X, CARD_Y + 16);
    ctx.quadraticCurveTo(CARD_X, CARD_Y, CARD_X + 16, CARD_Y);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(bannerImg, CARD_X, CARD_Y, CARD_W, BANNER_H);
    ctx.restore();
    ctx.fillStyle = "rgba(13, 20, 32, 0.08)";
    ctx.fillRect(CARD_X, CARD_Y + BANNER_H, CARD_W, 2);
    currentY += BANNER_H + PADDING;
  } else {
    currentY += PADDING * 2;
  }

  const leftAlign = CARD_X + PADDING;
  const rightAlign = CARD_X + CARD_W - PADDING;

  ctx.fillStyle = "#5c7284";
  ctx.font = "600 10px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("BILLED TO", leftAlign, currentY);
  ctx.textAlign = "right";
  ctx.fillText("OFFICIAL RECEIPT", rightAlign, currentY);

  ctx.fillStyle = "#17222c";
  ctx.font = "700 16px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(clientName, leftAlign, currentY + 20);

  ctx.fillStyle = "#5c7284";
  ctx.font = "500 12px monospace";
  ctx.textAlign = "right";
  ctx.fillText(dateStr, rightAlign, currentY + 20);

  currentY += 40 + SECTION_GAP;

  if (standardItems.length > 0) {
      ctx.fillStyle = "#627789";
      ctx.font = "700 9px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("DESCRIPTION", leftAlign, currentY);
      ctx.textAlign = "right";
      ctx.fillText("AMOUNT", rightAlign, currentY);

      currentY += 12;

      ctx.strokeStyle = "#cfdce4";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(leftAlign, currentY);
      ctx.lineTo(rightAlign, currentY);
      ctx.stroke();
      ctx.setLineDash([]);

      currentY += 24;

      for (const item of standardItems) {
        const itemPhp = getPhp(item.price);
        const itemUsd = getUsd(item.price);
        const displayPrice = currency === "PHP"
          ? `₱${itemPhp.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : `$${itemUsd.toFixed(2)}`;

        ctx.textAlign = "left";
        ctx.fillStyle = "#17222c";
        ctx.font = "600 13px sans-serif";
        const shortName = item.name.length > 40 ? item.name.slice(0, 40) + "…" : item.name;
        ctx.fillText(shortName, leftAlign, currentY);

        ctx.fillStyle = "#627789";
        ctx.font = "500 10px monospace";
        ctx.fillText(item.detail, leftAlign, currentY + 16);

        ctx.textAlign = "right";
        ctx.fillStyle = "#4d7a99";
        ctx.font = "700 14px 'JetBrains Mono', monospace";
        ctx.fillText(displayPrice, rightAlign, currentY + 8);

        currentY += LINE_H;
      }
  }

  if (explorationRegions.length > 0) {
      currentY += standardItems.length > 0 ? 10 : 0;

      ctx.fillStyle = "#17222c";
      ctx.font = "800 12px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("WORLD EXPLORATION BREAKDOWN", leftAlign, currentY);
      currentY += 24;

      for (const { region, bundleItem, areaItems, compassItem } of explorationRegions) {
          ctx.fillStyle = "#eef3f6";
          roundRect(ctx, leftAlign, currentY, CARD_W - PADDING * 2, 24, 4);
          ctx.fill();
          ctx.fillStyle = "#17222c";
          ctx.font = "800 11px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(region.name.toUpperCase(), CARD_X + CARD_W / 2, currentY + 16);
          currentY += 24;

          const col1 = leftAlign + 8;
          const col2 = leftAlign + 190;
          const col3 = leftAlign + 255;
          const col4 = leftAlign + 370;
          const col5 = rightAlign - 8;

          ctx.fillStyle = "#627789";
          ctx.font = "700 9px sans-serif";

          ctx.textAlign = "left";
          ctx.fillText("AREA", col1, currentY + 14);

          ctx.textAlign = "center";
          ctx.fillText("CURRENT", col2, currentY + 14);

          ctx.fillText("MISSING", col3, currentY + 14);

          ctx.textAlign = "right";
          ctx.fillText("RATE / BUNDLE", col4, currentY + 14);
          ctx.fillText("TOTAL", col5, currentY + 14);

          currentY += 22;

          let regionSubtotal = 0;

          if (bundleItem) {
            const totalVal = currency === "PHP" ? getPhp(bundleItem.price) : getUsd(bundleItem.price);
            regionSubtotal += totalVal;

            ctx.fillStyle = "#17222c";
            ctx.font = "600 11px sans-serif";
            ctx.textAlign = "left";
            ctx.fillText("Full Region Bundle", col1, currentY + 14);

            ctx.fillStyle = "#5c7284";
            ctx.font = "500 11px monospace";
            ctx.textAlign = "center";
            ctx.fillText("—", col2, currentY + 14);
            ctx.fillText("100%", col3, currentY + 14);

            ctx.textAlign = "right";
            ctx.fillText("Bundle", col4, currentY + 14);

            ctx.fillStyle = "#4d7a99";
            ctx.font = "700 11px monospace";
            ctx.fillText(
              currency === "PHP"
                ? `₱${totalVal.toLocaleString("en-PH", { maximumFractionDigits: 2 })}`
                : `$${totalVal.toFixed(2)}`,
              col5,
              currentY + 14
            );

            currentY += 20;
          } else {
            for (const { subArea, item, progress } of areaItems) {
              const missingPct = 100 - progress;
              const totalVal = currency === "PHP" ? getPhp(item.price) : getUsd(item.price);
              regionSubtotal += totalVal;

              const displayRate = currency === "PHP"
                ? `₱${subArea.pricePerPct.php}`
                : `$${subArea.pricePerPct.usd.toFixed(2)}`;

              ctx.fillStyle = "#17222c";
              ctx.font = "600 11px sans-serif";
              ctx.textAlign = "left";
              const areaName = subArea.name.length > 25 ? `${subArea.name.slice(0, 25)}…` : subArea.name;
              ctx.fillText(areaName, col1, currentY + 14);

              ctx.font = "500 11px monospace";
              ctx.fillStyle = "#5c7284";
              ctx.textAlign = "center";
              ctx.fillText(`${progress}%`, col2, currentY + 14);
              ctx.fillText(`${missingPct}%`, col3, currentY + 14);

              ctx.textAlign = "right";
              ctx.fillText(displayRate, col4, currentY + 14);

              ctx.fillStyle = "#4d7a99";
              ctx.font = "700 11px monospace";
              ctx.fillText(
                currency === "PHP"
                  ? `₱${totalVal.toLocaleString("en-PH", { maximumFractionDigits: 2 })}`
                  : `$${totalVal.toFixed(2)}`,
                col5,
                currentY + 14
              );

              currentY += 20;
            }
          }

          if (compassItem) {
            const surchargeVal = currency === "PHP" ? 60 : 1.60;
            regionSubtotal += surchargeVal;

            ctx.fillStyle = "#b3303f";
            ctx.font = "600 11px sans-serif";
            ctx.textAlign = "left";
            ctx.fillText("No Compass Surcharge", col1, currentY + 14);

            ctx.textAlign = "right";
            ctx.font = "700 11px monospace";
            ctx.fillText(currency === "PHP" ? "+₱60" : "+$1.60", col5, currentY + 14);

            currentY += 20;
          }

          ctx.beginPath();
          ctx.moveTo(leftAlign, currentY + 4);
          ctx.lineTo(rightAlign, currentY + 4);
          ctx.strokeStyle = "#e2eaef";
          ctx.stroke();

          ctx.fillStyle = "#17222c";
          ctx.font = "800 10px sans-serif";
          ctx.textAlign = "left";
          ctx.fillText("REGION SUBTOTAL", col1, currentY + 22);

          ctx.textAlign = "right";
          ctx.font = "800 12px monospace";
          ctx.fillStyle = "#4d7a99";
          ctx.fillText(
            currency === "PHP"
              ? `₱${regionSubtotal.toLocaleString("en-PH", { maximumFractionDigits: 2 })}`
              : `$${regionSubtotal.toFixed(2)}`,
            col5,
            currentY + 22
          );

          currentY += 34;
      }
  }

  currentY += SECTION_GAP;

  ctx.fillStyle = "#eef3f6";
  roundRect(ctx, leftAlign, currentY, CARD_W - (PADDING * 2), boxHeight, 12);
  ctx.fill();
  ctx.strokeStyle = "#e2eaef";
  ctx.lineWidth = 1;
  roundRect(ctx, leftAlign, currentY, CARD_W - (PADDING * 2), boxHeight, 12);
  ctx.stroke();

  breakdown.forEach(({ label, value, color }, i) => {
    ctx.fillStyle = color;
    ctx.font = "700 11px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, leftAlign + 16, currentY + 24 + i * 20);
    ctx.textAlign = "right";
    ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.fillText(value, rightAlign - 16, currentY + 24 + i * 20);
  });
  currentY += breakdownH;

  ctx.textAlign = "left";
  ctx.fillStyle = "#5c7284";
  ctx.font = "700 10px sans-serif";
  ctx.fillText("GRAND TOTAL", leftAlign + 16, currentY + 24);

  const bigTotal = currency === "PHP"
    ? `₱${totalPhp.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `$${totalUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const smallTotal = currency === "PHP"
    ? `≈ $${totalUsd.toFixed(2)} USD`
    : `≈ ₱${totalPhp.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  ctx.fillStyle = "#5c7284";
  ctx.font = "500 12px monospace";
  ctx.fillText(smallTotal, leftAlign + 16, currentY + 46);

  ctx.textAlign = "right";
  ctx.fillStyle = "#17222c";
  ctx.font = "800 26px 'JetBrains Mono', monospace";
  ctx.fillText(bigTotal, rightAlign - 16, currentY + 40);

  currentY += 64 + SECTION_GAP + 10;

  ctx.textAlign = "center";
  ctx.fillStyle = "#5c7284";
  ctx.font = "500 11px sans-serif";
  ctx.fillText("Thank you for choosing Zapolyarny Bureau Piloting Services", CARD_X + (CARD_W / 2), currentY);
  ctx.fillStyle = "#627789";
  ctx.font = "500 10px sans-serif";
  ctx.fillText("@ZBPServices · discord.gg/Xmx4HDzDNu", CARD_X + (CARD_W / 2), currentY + 16);

  const drawnBottom = currentY + 16 + FOOTER_BOTTOM_PAD;
  if (Math.abs(drawnBottom - (CARD_Y + cardH)) > 0.5) {
    console.warn(`Receipt height mismatch: card ends at ${CARD_Y + cardH}, content at ${drawnBottom}`);
  }

  const link = document.createElement("a");
  link.download = `ZBP_Receipt_${clientName.replace(/\s+/g, "_")}_${Date.now()}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}