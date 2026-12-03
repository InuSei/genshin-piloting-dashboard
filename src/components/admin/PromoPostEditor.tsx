// "Promo Post" tab of the Price Editor: builds Discord promo text to copy and paste.
// Drafts and footer stay in this browser; nothing here changes the live catalog.

import { useState, type ReactNode } from "react";
import { Copy, FilePlus2, Trash2 } from "lucide-react";
import { useStoredState } from "../../useStoredState";
import type { CatalogGame, CatalogPrice } from "../../data/catalog";
import {
  DEFAULT_SETTINGS,
  DISCORD_LIMIT,
  EMPTY_DRAFT,
  buildPromoPost,
  formatPromoPrice,
  lineFromOption,
  listPromoWarnings,
  newLine,
  newSection,
  roman,
  sectionItemsTotal,
  type PromoBullet,
  type PromoDraft,
  type PromoLine,
  type PromoLineKind,
  type PromoOption,
  type PromoPricing,
  type PromoSection,
  type PromoSettings,
} from "../../data/promoPost";
import { AddButton, IconButton, MoveButtons, RatePair, move } from "./CatalogEditor";

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const MAX_RESULTS = 40;

const FIELD =
  "w-full min-w-0 px-2.5 py-2 rounded-lg text-[13px] bg-white border border-[#cfdce4] text-[#17222c] outline-none transition-all focus:border-[#4d7a99] focus:ring-2 focus:ring-[rgba(77,122,153,0.18)]";
const SELECT = "px-1.5 py-2 rounded-lg text-[12px] font-semibold bg-white border border-[#cfdce4] text-[#3c4d59]";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="text-[11px] font-bold" style={{ color: "#56697a" }}>{label}</span>
      {children}
    </label>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold shrink-0" style={{ color: "#56697a" }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function Prices({ label, price, onChange }: { label: string; price: CatalogPrice; onChange: (p: CatalogPrice) => void }) {
  return (
    <div className="w-[210px] shrink-0">
      <RatePair
        label={label}
        valuePhp={price.php}
        valueUsd={price.usd}
        onPhp={(php) => onChange({ ...price, php })}
        onUsd={(usd) => onChange({ ...price, usd })}
      />
    </div>
  );
}

function PriceNote({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      placeholder="(360 GC)"
      className={`${FIELD} !w-28 shrink-0`}
    />
  );
}

function LineRow({
  line,
  index,
  count,
  sectionPricing,
  onChange,
  onMove,
  onDelete,
}: {
  line: PromoLine;
  index: number;
  count: number;
  sectionPricing: PromoPricing;
  onChange: (fn: (draft: PromoLine) => void) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const label = line.text || `Line ${index + 1}`;
  const canPrice = sectionPricing !== "each" && (line.kind === "bullet" || line.kind === "small");
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-[#f7fafc]">
      <select
        aria-label={`${label} style`}
        value={line.kind}
        onChange={(e) => onChange((d) => { d.kind = e.target.value as PromoLineKind; })}
        className={SELECT}
      >
        <option value="bullet">Bullet</option>
        <option value="small">Small •</option>
        <option value="note">Note</option>
        <option value="text">Plain text</option>
      </select>
      <input
        type="text"
        value={line.text}
        aria-label={`Line ${index + 1} text`}
        placeholder="Line text"
        onChange={(e) => onChange((d) => { d.text = e.target.value; })}
        className={`${FIELD} !w-auto flex-1 basis-48`}
      />
      {canPrice && <Check label="Price" checked={line.showPrice} onChange={(v) => onChange((d) => { d.showPrice = v; })} />}
      {canPrice && line.showPrice && (
        <>
          <Prices label={label} price={line.price} onChange={(price) => onChange((d) => { d.price = price; })} />
          <PriceNote label={`${label} price note`} value={line.priceNote} onChange={(v) => onChange((d) => { d.priceNote = v; })} />
        </>
      )}
      <div className="flex items-center shrink-0">
        <MoveButtons index={index} count={count} onMove={onMove} what={label} />
        <IconButton label={`Delete ${label}`} onClick={onDelete} danger>
          <Trash2 size={14} />
        </IconButton>
      </div>
    </div>
  );
}

function ServicePicker({ options, taken, onAdd }: { options: PromoOption[]; taken: Set<string>; onAdd: (picked: PromoOption[]) => void }) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = words.length === 0
    ? []
    : options.filter((o) => !taken.has(o.id) && words.every((w) => `${o.path} ${o.name}`.toLowerCase().includes(w)));
  const shown = matches.slice(0, MAX_RESULTS);
  return (
    <div className="flex flex-col gap-1.5">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search services to add"
        placeholder="Add from pricelist: type a service, region or quest name"
        className={FIELD}
      />
      {words.length > 0 && (
        <div className="rounded-lg overflow-hidden" style={{ border: "1px solid #e2eaef" }}>
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] font-semibold" style={{ background: "#f7fafc", color: "#56697a" }}>
            <span role="status">
              {matches.length === 0 ? "No matches" : `${matches.length} found${matches.length > MAX_RESULTS ? `, showing ${MAX_RESULTS}` : ""}`}
            </span>
            {shown.length > 1 && matches.length <= MAX_RESULTS && (
              <button type="button" onClick={() => { onAdd(shown); setQuery(""); }} className="font-bold hover:underline" style={{ color: "#4d7a99" }}>
                Add all {shown.length}
              </button>
            )}
          </div>
          <div className="max-h-56 overflow-y-auto flex flex-col">
            {shown.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => onAdd([o])}
                className="flex items-center justify-between gap-3 px-2.5 py-1.5 text-left hover:bg-[#eef3f6]"
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold" style={{ color: "#17222c" }}>{o.name}</span>
                  <span className="block text-[11px]" style={{ color: "#627789" }}>{o.path}</span>
                </span>
                <span className="text-[12px] font-mono font-bold shrink-0" style={{ color: "#4d7a99" }}>{formatPromoPrice(o.price) || "no price"}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SectionEditor({
  section,
  index,
  count,
  options,
  onChange,
  onMove,
  onDelete,
}: {
  section: PromoSection;
  index: number;
  count: number;
  options: PromoOption[];
  onChange: (fn: (draft: PromoSection) => void) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const label = section.title || `Section ${index + 1}`;
  const total = formatPromoPrice(sectionItemsTotal(section));
  return (
    <div className="bg-white rounded-2xl overflow-hidden" style={{ border: "1px solid #e2eaef" }}>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3" style={{ background: "#f7fafc", borderBottom: "1px solid #eef3f6" }}>
        <span className="font-mono text-[12px] font-bold w-6" style={{ color: "#4d7a99" }}>{roman(index + 1)}.</span>
        <input
          type="text"
          value={section.title}
          aria-label={`Section ${index + 1} title`}
          placeholder="Section title, e.g. Archon Quest Bundle"
          onChange={(e) => onChange((d) => { d.title = e.target.value; })}
          className={`${FIELD} !w-auto flex-1 basis-48 font-bold`}
        />
        <div className="flex items-center">
          <MoveButtons index={index} count={count} onMove={onMove} what={label} />
          <IconButton
            label={`Delete ${label}`}
            danger
            onClick={() => {
              if (section.lines.length === 0 || confirm(`Delete “${label}” and its ${section.lines.length} line(s)?`)) onDelete();
            }}
          >
            <Trash2 size={14} />
          </IconButton>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full">
          <select
            aria-label={`${label} pricing`}
            value={section.pricing}
            onChange={(e) => onChange((d) => { d.pricing = e.target.value as PromoPricing; })}
            className={SELECT}
          >
            <option value="item">Price per item</option>
            <option value="bundle">Bundle price</option>
            <option value="each">Same price each</option>
          </select>
          <select
            aria-label={`${label} bullet`}
            value={section.bullet}
            onChange={(e) => onChange((d) => { d.bullet = e.target.value as PromoBullet; })}
            className={SELECT}
          >
            <option value="emoji">Emoji bullet</option>
            <option value="•">• bullet</option>
            <option value="▸">▸ bullet</option>
          </select>
          {section.pricing !== "item" && (
            <>
              <Prices label={label} price={section.price} onChange={(price) => onChange((d) => { d.price = price; })} />
              <PriceNote label={`${label} price note`} value={section.priceNote} onChange={(v) => onChange((d) => { d.priceNote = v; })} />
            </>
          )}
          {section.pricing === "bundle" && (
            <>
              <Check label="Cross out old price" checked={section.showOldPrice} onChange={(v) => onChange((d) => { d.showOldPrice = v; })} />
              {section.showOldPrice && (
                <Prices label={`${label} old`} price={section.oldPrice} onChange={(price) => onChange((d) => { d.oldPrice = price; })} />
              )}
              {total && <span className="text-[12px] font-semibold" style={{ color: "#56697a" }}>Items total: {total}</span>}
            </>
          )}
        </div>
      </div>
      <div className="p-3 flex flex-col gap-1">
        {section.lines.map((line, li) => (
          <LineRow
            key={li}
            line={line}
            index={li}
            count={section.lines.length}
            sectionPricing={section.pricing}
            onChange={(fn) => onChange((d) => fn(d.lines[li]))}
            onMove={(dir) => onChange((d) => move(d.lines, li, dir))}
            onDelete={() => onChange((d) => { d.lines.splice(li, 1); })}
          />
        ))}
        <div className="px-2 pt-1 flex flex-col gap-2">
          <ServicePicker
            options={options}
            taken={new Set(section.lines.flatMap((l) => l.catalogId ?? []))}
            onAdd={(picked) => onChange((d) => { d.lines.push(...picked.map(lineFromOption)); })}
          />
          <div className="flex flex-wrap gap-2">
            <AddButton onClick={() => onChange((d) => { d.lines.push(newLine("bullet")); })}>Own line</AddButton>
            <AddButton onClick={() => onChange((d) => { d.lines.push(newLine("note")); })}>Note</AddButton>
            <AddButton onClick={() => onChange((d) => { d.lines.push(newLine("text")); })}>Plain text</AddButton>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PromoPostEditor({ game, options }: { game: CatalogGame; options: PromoOption[] }) {
  const [draft, setDraft] = useStoredState<PromoDraft>(`zb-${game}-promo-draft`, EMPTY_DRAFT);
  const [settings, setSettings] = useStoredState<PromoSettings>(`zb-${game}-promo-settings`, DEFAULT_SETTINGS);
  const [copyStatus, setCopyStatus] = useState("");

  const edit = (fn: (d: PromoDraft) => void) => {
    setCopyStatus("");
    setDraft((prev) => {
      const next = clone(prev);
      fn(next);
      return next;
    });
  };
  const set = (key: keyof PromoSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { value } = e.target;
    setCopyStatus("");
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const post = buildPromoPost(draft, settings);
  const warnings = listPromoWarnings(draft, options, post.length);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(post);
      setCopyStatus("Copied! Paste it into Discord.");
    } catch {
      setCopyStatus("Couldn't copy. Click the text, then press Ctrl+A and Ctrl+C.");
    }
  };

  return (
    <section className="animate-fade-up grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
      <div className="flex flex-col gap-4 min-w-0">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-[20px] font-extrabold tracking-tight" style={{ color: "#17222c" }}>Promo Post</h2>
            <p className="text-[13px] font-medium mt-0.5" style={{ color: "#5c7284" }}>
              Build a Discord post to copy. Saved in this browser only; it never changes your prices.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (confirm("Start a new post? This clears the intro and all sections. Your footer and emojis stay.")) edit((d) => Object.assign(d, EMPTY_DRAFT));
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-bold bg-white hover:bg-[#eef3f6]"
            style={{ border: "1px solid #cfdce4", color: "#4d7a99" }}
          >
            <FilePlus2 size={14} aria-hidden="true" />
            New post
          </button>
        </div>

        <div className="bg-white rounded-2xl p-4 flex flex-col gap-3" style={{ border: "1px solid #e2eaef" }}>
          <Field label="Title (turned into fancy bold)">
            <input type="text" value={draft.title} onChange={(e) => edit((d) => { d.title = e.target.value; })} placeholder="Feeling the pressure?" className={FIELD} />
          </Field>
          <Field label="Text after the title">
            <textarea rows={2} value={draft.intro} onChange={(e) => edit((d) => { d.intro = e.target.value; })} placeholder="Grab our packages before the Version 7.2 content rewards disappear." className={FIELD} />
          </Field>
          <Field label="Promo line (small text)">
            <input type="text" value={draft.promoLine} onChange={(e) => edit((d) => { d.promoLine = e.target.value; })} placeholder="Enjoy our NEW DISCOUNTED PRICES for a limited time!" className={FIELD} />
          </Field>
        </div>

        {draft.sections.map((section, si) => (
          <SectionEditor
            key={si}
            section={section}
            index={si}
            count={draft.sections.length}
            options={options}
            onChange={(fn) => edit((d) => fn(d.sections[si]))}
            onMove={(dir) => edit((d) => move(d.sections, si, dir))}
            onDelete={() => edit((d) => { d.sections.splice(si, 1); })}
          />
        ))}
        <AddButton onClick={() => edit((d) => { d.sections.push(newSection()); })}>Add section</AddButton>

        <details className="bg-white rounded-2xl p-4" style={{ border: "1px solid #e2eaef" }}>
          <summary className="cursor-pointer text-[13px] font-bold" style={{ color: "#17222c" }}>Footer and emojis</summary>
          <div className="flex flex-col gap-3 pt-3">
            <Field label="Footer (order link and role pings)">
              <textarea rows={5} value={settings.footer} onChange={set("footer")} className={`${FIELD} font-mono`} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Bullet emoji"><input type="text" value={settings.bulletEmoji} onChange={set("bulletEmoji")} className={FIELD} /></Field>
              <Field label="Note emoji"><input type="text" value={settings.noteEmoji} onChange={set("noteEmoji")} className={FIELD} /></Field>
              <Field label="Promo line emoji"><input type="text" value={settings.promoEmoji} onChange={set("promoEmoji")} className={FIELD} /></Field>
            </div>
          </div>
        </details>
      </div>

      <div className="bg-white rounded-2xl p-4 flex flex-col gap-3 lg:sticky lg:top-20" style={{ border: "1px solid #e2eaef" }}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold" style={{ color: "#17222c" }}>Text to paste</h3>
          <span className="text-[12px] font-mono font-bold" style={{ color: post.length > DISCORD_LIMIT ? "#b3303f" : "#56697a" }}>
            {post.length} / {DISCORD_LIMIT}
          </span>
        </div>
        <textarea readOnly value={post} aria-label="Post text to paste" rows={16} className={`${FIELD} resize-y`} />
        {warnings.length > 0 && (
          <ul className="flex flex-col gap-1 rounded-lg px-3 py-2 text-[12px] font-semibold max-h-48 overflow-y-auto" style={{ color: "#b45309", border: "1px solid rgba(217,119,6,0.4)" }}>
            {warnings.map((w, i) => <li key={i}>⚠ {w}</li>)}
          </ul>
        )}
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-bold"
          style={{ background: "linear-gradient(135deg, #4d7a99, #8fb8d1)", color: "#0d1420" }}
        >
          <Copy size={14} aria-hidden="true" />
          Copy post
        </button>
        <p role="status" className="text-[12px] font-semibold min-h-4" style={{ color: "#56697a" }}>{copyStatus}</p>
      </div>
    </section>
  );
}
