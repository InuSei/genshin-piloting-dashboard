import { useRef, useSyncExternalStore } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { CATEGORIES, type PriceValue, type Category } from "../data/services";
import { JumpSelect, sectionId, serviceJumpGroups } from "../components/JumpSelect";
import { HSR_CATEGORIES } from "../data/hsrServices";
import { EXPLORATION_REGIONS, getRegionBundlePrice } from "../data/explorationRegions";
import {
  getPriceRevision,
  subscribeToPriceOverrides,
} from "../data/priceStorage";

export function formatPrice(price: PriceValue): string {
  const php = typeof price === "object" ? price.php : price;
  const usd = typeof price === "object" ? price.usd : price / 60.75;

  if (php === 0 && usd === 0) return "Free";
  const phpLabel = php.toLocaleString("en-PH", {
    minimumFractionDigits: Number.isInteger(php) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `₱${phpLabel} / $${usd.toFixed(2)}`;
}

function buildExplorationRates() {
  return EXPLORATION_REGIONS.map((region) => ({
    name: region.name,
    tag: region.tag,
    bundle: getRegionBundlePrice(region),
    areas: region.subAreas.map((area) => ({
      name: area.name,
      partial: area.pricePerPct,
    })),
  }));
}

interface PricelistGame {
  key: "genshin" | "hsr";
  gameName: string;
  shortName: string;
  banner: string;
  bannerWidth: number;
  bannerHeight: number;
  categories: Category[];
  showPctRates: boolean;
}

const GAMES: Record<"genshin" | "hsr", PricelistGame> = {
  genshin: {
    key: "genshin",
    gameName: "Genshin Impact",
    shortName: "Genshin",
    banner: "hero-banner.webp",
    bannerWidth: 1772,
    bannerHeight: 657,
    categories: CATEGORIES,
    showPctRates: true,
  },
  hsr: {
    key: "hsr",
    gameName: "Honkai: Star Rail",
    shortName: "Star Rail",
    banner: "hero-banner2.webp",
    bannerWidth: 851,
    bannerHeight: 315,
    categories: HSR_CATEGORIES,
    showPctRates: false,
  },
};

function GameSwitch({ game }: { game: PricelistGame }) {
  return (
    <div
      className="flex items-center p-1 rounded-full shrink-0"
      style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(77, 122, 153, 0.28)" }}
    >
      {(Object.keys(GAMES) as Array<"genshin" | "hsr">).map((key) => {
        const isActive = game.key === key;
        return (
          <Link
            key={key}
            to={`/pricelist/${key}`}
            className="flex items-center justify-center px-3.5 py-1.5 rounded-full transition-all duration-200 whitespace-nowrap text-[12px]"
            style={
              isActive
                ? { background: "linear-gradient(135deg, #4d7a99, #8fb8d1)", color: "#0d1420", fontWeight: 700 }
                : { background: "transparent", color: "#a9bccb", fontWeight: 500 }
            }
          >
            {GAMES[key].shortName}
          </Link>
        );
      })}
    </div>
  );
}

function PricelistPage({ game }: { game: PricelistGame }) {
  useSyncExternalStore(subscribeToPriceOverrides, getPriceRevision, getPriceRevision);
  const explorationRates = buildExplorationRates();
  const [searchParams, setSearchParams] = useSearchParams();
  const sectionRef = useRef<HTMLElement>(null);
  // the tab lives in the link so Back, reload and shared links keep it
  const category = game.categories.find((c) => c.id === searchParams.get("tab")) ?? game.categories[0];
  const showsRegionRates = game.showPctRates && category.id === "exploration";
  const jumpGroups = showsRegionRates
    ? [{ label: "Regions", sections: explorationRates.map((r) => ({ id: sectionId(r.name), label: r.name })) }]
    : serviceJumpGroups(category.services);

  return (
    <div
      className="min-h-screen text-[#17222c] font-sans selection:bg-[#4d7a99]/20 flex flex-col"
      style={{ background: "linear-gradient(180deg, #f2f6f9 0%, #e8eef3 100%)" }}
    >
      <title>{`${game.gameName} Pricelist — Zapolyarny Bureau`}</title>

      <a
        href="https://discord.gg/eqwajc5pea"
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 px-5 py-3 rounded-full text-[14px] font-bold transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d7a99]"
        style={{ background: "linear-gradient(135deg, #4d7a99, #8fb8d1)", color: "#0d1420", boxShadow: "0 8px 24px rgba(13, 20, 32, 0.35)" }}
      >
        <MessageCircle size={18} aria-hidden="true" />
        Order on Discord
      </a>

      <header style={{ background: "rgba(13, 20, 32, 0.92)" }}>
        <div className="max-w-4xl mx-auto w-full px-4 md:px-6 pt-4 sm:pt-5 pb-2 sm:pb-3">
          <div className="flex items-center justify-between gap-4">
            <div className="leading-tight min-w-0">
              <h1 className="font-mono text-[14px] tracking-[0.05em] sm:text-[18px] sm:tracking-[0.15em] font-bold uppercase" style={{ color: "#eef3f6" }}>
                Zapolyarny Bureau
              </h1>
              <p className="font-sans text-[11px] font-bold tracking-widest uppercase" style={{ color: "#8fb8d1" }}>
                <span className="hidden sm:inline">{game.gameName} — Piloting Services · </span>Official Pricelist
              </p>
            </div>
            <GameSwitch game={game} />
          </div>
        </div>
      </header>

      {/* only the tabs stay pinned so phones keep most of the screen for prices */}
      <div
        className="sticky top-0 z-50"
        style={{ background: "rgba(13, 20, 32, 0.92)", backdropFilter: "blur(24px)", borderBottom: "1px solid rgba(77, 122, 153, 0.25)" }}
      >
        <div className="max-w-4xl mx-auto w-full px-4 md:px-6 pt-1 pb-2 sm:pb-3">
          <nav
            className="flex flex-wrap items-center p-1 sm:p-1.5 rounded-2xl w-full"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(77, 122, 153, 0.25)" }}
          >
            {game.categories.map((tab) => {
              const isActive = category.id === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setSearchParams({ tab: tab.id }, { replace: true });
                    // only move when the heading is hidden behind the pinned tabs
                    const section = sectionRef.current;
                    if (section && section.getBoundingClientRect().top < parseFloat(getComputedStyle(section).scrollMarginTop)) {
                      section.scrollIntoView();
                    }
                  }}
                  className="flex items-center justify-center px-3 sm:px-5 py-2 rounded-full transition-all duration-200 whitespace-nowrap shrink-0 text-[13px] sm:text-[14px]"
                  style={
                    isActive
                      ? { background: "linear-gradient(135deg, #4d7a99, #8fb8d1)", color: "#0d1420", fontFamily: "'Inter', sans-serif", fontWeight: 700 }
                      : { background: "transparent", color: "#a9bccb", fontFamily: "'Inter', sans-serif", fontWeight: 500 }
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
          <JumpSelect groups={jumpGroups} className="mt-2" />
        </div>
      </div>

      <main className="max-w-4xl mx-auto w-full px-4 py-5 sm:py-8 md:px-6 flex flex-col gap-5 sm:gap-8 flex-1">

        <div className="w-full rounded-2xl overflow-hidden shadow-sm flex shrink-0" style={{ border: "1px solid rgba(77,122,153,0.2)", boxShadow: "0 12px 40px rgba(23,34,44,0.12)" }}>
          <img src={`/${game.banner}`} width={game.bannerWidth} height={game.bannerHeight} alt={`Zapolyarny Bureau ${game.gameName} Piloting Services Banner`} className="w-full h-auto block" />
        </div>

        <section ref={sectionRef} key={`${game.key}-${category.id}`} className="scroll-mt-40 sm:scroll-mt-32 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">

          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-12 rounded-full shrink-0" style={{ background: "linear-gradient(180deg, #4d7a99, #8fb8d1)" }} />
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight" style={{ color: "#17222c" }}>
                {category.label}
              </h2>
              <p className="text-[13px] font-medium mt-0.5 leading-snug" style={{ color: "#5c7284" }}>
                {category.description}
              </p>
            </div>
          </div>

          {showsRegionRates ? (
            <div className="flex flex-col gap-6">
              <div className="rounded-2xl p-5 flex gap-4 items-start shadow-sm" style={{ background: "#eef3f6", border: "1px solid #cfdce4" }}>
                <div>
                  <h4 className="text-[14px] font-bold mb-1" style={{ color: "#17222c" }}>Custom Pricing Available</h4>
                  <p className="text-[13px] leading-relaxed" style={{ color: "#5c7284" }}>
                    If you have already partially explored a region, your price will be dynamically calculated based on your current map percentage. The rates below are benchmarks—please message us directly with a screenshot of your map progress for an exact, discounted quote!
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm overflow-hidden" style={{ border: "1px solid #e2eaef" }}>
                <div className="hidden md:flex items-center justify-between p-4" style={{ background: "#eef3f6", borderBottom: "1px solid #e2eaef" }}>
                  <div className="w-1/2 font-bold text-[12px] uppercase tracking-widest" style={{ color: "#56697a" }}>Region</div>
                  <div className="w-1/2 flex justify-end pr-4">
                    <div className="font-bold text-[12px] uppercase tracking-widest text-right w-36" style={{ color: "#56697a" }}>100% Region Bundle</div>
                  </div>
                </div>
                <div className="flex flex-col">
                  {explorationRates.map((region) => (
                    <div key={region.name} id={sectionId(region.name)} className="scroll-mt-40 sm:scroll-mt-32 flex flex-col">
                      <div className="flex items-center justify-between gap-3 px-4 py-2.5" style={{ background: "#f7fafc", borderBottom: "1px solid #e2eaef" }}>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-extrabold text-[13px] tracking-wide" style={{ color: "#3c4d59" }}>{region.name}</span>
                          <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded shrink-0" style={{ color: "#627789", background: "#eef3f6" }}>{region.tag}</span>
                        </div>
                        <span className="text-[15px] font-mono font-bold shrink-0" style={{ color: "#4d7a99" }}>{formatPrice(region.bundle)}</span>
                      </div>
                      {region.areas.map((area, idx) => (
                        <div
                          key={area.name}
                          className={`flex flex-col md:flex-row md:items-center justify-between p-4 md:px-4 md:py-3 gap-3 md:gap-0 ${idx !== region.areas.length - 1 ? "border-b" : ""}`}
                          style={{ borderColor: "#e2eaef" }}
                        >
                          <div className="font-bold text-[14px] md:w-1/2" style={{ color: "#17222c" }}>
                            <span className="align-middle">{area.name}</span>
                          </div>
                          <div className="flex justify-between md:justify-end md:w-1/2 md:gap-12 md:pr-4">
                            <div className="flex flex-col md:items-end w-24">
                              <span className="text-[10px] uppercase tracking-widest font-bold md:hidden mb-0.5" style={{ color: "#627789" }}>Per 1%</span>
                              <span className="text-[12px] font-mono font-bold" style={{ color: "#4d7a99" }}>{formatPrice(area.partial)}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {category.services.map((service) => (
                <div
                  key={service.id}
                  id={service.groups ? undefined : sectionId(service.id)}
                  className="scroll-mt-40 sm:scroll-mt-32 bg-white rounded-2xl p-6 shadow-sm flex flex-col gap-5 w-full"
                  style={{ border: "1px solid #e2eaef" }}
                >
                  <div className="border-b pb-3" style={{ borderColor: "#e2eaef" }}>
                    <h3 className="font-bold text-[18px] leading-tight" style={{ color: "#17222c" }}>{service.name}</h3>
                    {service.description && (
                       <p className="text-[13px] mt-1.5 leading-relaxed" style={{ color: "#5c7284" }}>{service.description}</p>
                    )}
                  </div>

                  {service.type === "nested-list" && service.groups ? (
                    <div className="columns-1 md:columns-2 gap-x-12">
                      {service.groups.map((group, gi) => (
                        <div key={group.name} id={sectionId(service.id, gi)} className="scroll-mt-40 sm:scroll-mt-32 flex flex-col gap-2.5 mb-8 break-inside-avoid">
                          <h4 className="text-[11px] font-extrabold uppercase tracking-widest border-b pb-1.5" style={{ color: "#627789", borderColor: "#eef3f6" }}>
                            {group.name}
                          </h4>
                          <div className="flex flex-col gap-1.5 pt-1">
                            {group.items.map(item => (
                              <div
                                key={item.id}
                                className={`flex justify-between items-start gap-4 py-1 ${item.isBundle ? "rounded-lg px-2 -mx-2" : ""}`}
                                style={item.isBundle ? { background: "#eef3f6", border: "1px solid #cfdce4" } : undefined}
                              >
                                <span className="text-[13px] font-medium leading-tight" style={{ color: item.isBundle ? "#17222c" : "#5c7284" }}>
                                  {item.name}
                                  {item.isBundle && (
                                    <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-widest align-middle" style={{ color: "#4d7a99", background: "rgba(77, 122, 153, 0.12)" }}>
                                      100%
                                    </span>
                                  )}
                                </span>
                                <span className="text-[13px] font-mono font-bold shrink-0" style={{ color: "#4d7a99" }}>
                                  {formatPrice(item.price)}
                                  {item.isQuantity && <span className="text-[10px] font-sans ml-1" style={{ color: "#627789" }}>ea</span>}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex justify-between items-center py-2">
                      <span className="text-[12px] font-bold uppercase tracking-widest" style={{ color: "#627789" }}>Base Rate</span>
                      <div className="text-right leading-none flex items-center gap-2">
                        <span className="text-[18px] font-mono font-bold" style={{ color: "#4d7a99" }}>
                          {formatPrice(service.basePrice)}
                        </span>
                        {service.type === "quantity" && (
                           <span className="text-[12px] font-sans font-medium mt-0.5" style={{ color: "#627789" }}>per unit</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer style={{ background: "#0d1420", borderTop: "1px solid rgba(77,122,153,0.2)" }}>
        <div className="max-w-4xl mx-auto w-full px-6 pt-8 pb-24 md:pb-8 flex flex-col md:flex-row items-center justify-between gap-6">

          <span className="font-mono text-[13px] font-bold tracking-[0.15em] uppercase" style={{ color: "#eef3f6" }}>
            Zapolyarny Bureau
          </span>

          <div className="flex items-center gap-6 text-[14px] font-medium" style={{ color: "#8fa4b3" }}>
            <a href="https://facebook.com/ZBPServices" target="_blank" rel="noreferrer" className="hover:text-[#8fb8d1] transition-colors">
              Facebook · @ZBPServices
            </a>
            <a href="https://x.com/ZBPServices" target="_blank" rel="noreferrer" className="hover:text-[#8fb8d1] transition-colors">
              X · @ZBPServices
            </a>
            <a href="https://discord.gg/eqwajc5pea" target="_blank" rel="noreferrer" className="hover:text-[#8fb8d1] transition-colors">
              Discord
            </a>
          </div>

        </div>
      </footer>
    </div>
  );
}

export function GenshinPricelist() {
  return <PricelistPage game={GAMES.genshin} />;
}

export function HsrPricelist() {
  return <PricelistPage game={GAMES.hsr} />;
}