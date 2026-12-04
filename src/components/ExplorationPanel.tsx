import { useCallback, type Dispatch, type SetStateAction } from "react";
import {
  EXPLORATION_REGIONS,
  regionTotal,
  regionAvgPct,
  regionHasSelection,
  getRegionBundlePrice,
  calculateAreaPrice,
  UNSELECTED,
  type ExplorationBundles,
  type ExplorationSelections,
} from "../data/explorationRegions";
import { JumpSelect, sectionId } from "./JumpSelect";

interface ExplorationPanelProps {
  selections: ExplorationSelections;
  onChange: (key: string, value: number) => void;
  bundledRegions: ExplorationBundles;
  onToggleBundle: (regionId: string) => void;
  noCompassRegions: Record<string, boolean>;
  onToggleCompass: (regionId: string) => void;
  openRegions: Set<string>;
  onOpenRegionsChange: Dispatch<SetStateAction<Set<string>>>;
}

export function ExplorationPanel({
  selections,
  onChange,
  bundledRegions,
  onToggleBundle,
  noCompassRegions,
  onToggleCompass,
  openRegions,
  onOpenRegionsChange,
}: ExplorationPanelProps) {
  const toggleRegion = useCallback((id: string) => {
    onOpenRegionsChange((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, [onOpenRegionsChange]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 mb-2 px-2">
        <div className="w-1 self-stretch min-h-11 rounded-full shrink-0" style={{ background: "linear-gradient(180deg, #4d7a99, #8fb8d1)" }} />
        <div>
          <p
            className="mb-0.5"
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: "10px",
              fontWeight: 700,
              color: "#8fb8d1",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
            }}
          >
            Explore By Region
          </p>
          <h2 style={{ fontFamily: "'Inter', sans-serif", fontSize: "22px", fontWeight: 800, color: "#f4f8fb", letterSpacing: "-0.02em", lineHeight: 1.1 }}>
            World Exploration
          </h2>
          <p style={{ fontFamily: "'Inter', sans-serif", fontSize: "13px", fontWeight: 500, color: "#a9bccb", marginTop: "4px" }}>
            Enter how much of each area the client has already explored (0 = not started). The price covers the rest.
          </p>
        </div>
      </div>

      <JumpSelect
        groups={[{ label: "Regions", sections: EXPLORATION_REGIONS.map((r) => ({ id: sectionId(r.id), label: r.name })) }]}
        className="sticky top-16 lg:-top-6 z-20 -mx-4 px-4 lg:-mx-6 lg:px-6 py-2 bg-[#0d1420]"
      />

      <div className="flex flex-col gap-3">
        {EXPLORATION_REGIONS.map((region) => {
          const isOpen = openRegions.has(region.id);
          const isBundleSelected = bundledRegions[region.id] ?? false;
          const bundlePrice = getRegionBundlePrice(region);
          const totalObj = regionTotal(region, selections, bundledRegions);
          const avgPct = regionAvgPct(region, selections);
          const hasData = regionHasSelection(region, selections, bundledRegions);
          const hasNoCompass = noCompassRegions[region.id] || false;
          const finalRegionPhp = totalObj.php + (hasData && hasNoCompass ? 60 : 0);

          return (
            <div
              key={region.id}
              id={sectionId(region.id)}
              className="scroll-mt-32 lg:scroll-mt-16 rounded-2xl overflow-hidden transition-all duration-300 bg-white"
              style={{
                border: hasData ? "1px solid rgba(77, 122, 153, 0.5)" : "1px solid rgba(77, 122, 153, 0.16)",
                boxShadow: hasData ? "0 8px 24px rgba(77, 122, 153, 0.14)" : "0 2px 8px rgba(77, 122, 153, 0.05)",
              }}
            >
              <button
                onClick={() => toggleRegion(region.id)}
                className="w-full flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-4 transition-colors duration-200 hover:bg-[#f4f8fa]"
              >
                <div
                  className="flex items-center justify-center w-6 h-6 rounded-full shrink-0"
                  style={{ border: "1px solid #cfdce4", background: "#eef3f6" }}
                >
                  <span style={{ color: "#4d7a99", fontSize: "13px", fontWeight: 800, lineHeight: 1 }}>
                    {isOpen ? "–" : "+"}
                  </span>
                </div>
                <span className="flex-1 min-w-24 text-left" style={{ fontFamily: "'Inter', sans-serif", fontSize: "16px", fontWeight: 700, color: hasData ? "#17222c" : "#3c4d59" }}>
                  {region.name}
                </span>
                <span
                  className="px-2.5 py-1 rounded-full"
                  style={{
                    fontFamily: "'Inter', sans-serif",
                    fontSize: "10px",
                    fontWeight: 700,
                    color: "#4d7a99",
                    background: "rgba(77, 122, 153, 0.1)",
                    border: "1px solid rgba(77, 122, 153, 0.2)",
                    letterSpacing: "0.05em",
                    textTransform: "uppercase",
                  }}
                >
                  {region.tag}
                </span>
                {hasData && (
                  <span
                    className="px-2.5 py-1 rounded-full"
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: "11px",
                      fontWeight: 700,
                      color: "#fff",
                      background: "linear-gradient(135deg, #4d7a99, #8fb8d1)",
                      boxShadow: "0 2px 6px rgba(77, 122, 153, 0.35)",
                    }}
                  >
                    {isBundleSelected ? "100% bundle" : `avg ${avgPct}%`}
                  </span>
                )}
                <span
                  className="ml-auto sm:min-w-[72px]"
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "16px",
                    fontWeight: 800,
                    color: hasData ? "#4d7a99" : "#627789",
                    textAlign: "right",
                  }}
                >
                  {hasData ? `₱${finalRegionPhp.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `₱0`}
                </span>
              </button>

              {isOpen && (
                <div style={{ borderTop: "1px solid rgba(77, 122, 153, 0.12)", background: "#fbfcfd" }}>
                  <div className="flex items-center gap-3 px-5 py-4 bg-white" style={{ borderBottom: "1px solid #e2eaef" }}>
                    <input
                      type="checkbox"
                      id={`bundle-${region.id}`}
                      checked={isBundleSelected}
                      onChange={() => onToggleBundle(region.id)}
                      className="w-4 h-4 rounded cursor-pointer shrink-0"
                      style={{ accentColor: "#4d7a99" }}
                    />
                    <label htmlFor={`bundle-${region.id}`} className="flex-1 min-w-0 cursor-pointer select-none">
                      <span className="block font-sans text-[13px] font-bold" style={{ color: "#17222c" }}>
                        Full Region Bundle
                      </span>
                      <span className="block font-sans text-[11px] font-medium mt-0.5" style={{ color: "#56697a" }}>
                        Select 100% remaining progress for every sub-area
                      </span>
                    </label>
                    <div className="text-right shrink-0">
                      <span className="block font-mono text-[14px] font-bold" style={{ color: isBundleSelected ? "#4d7a99" : "#5c7284" }}>
                        ₱{bundlePrice.php.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="block font-mono text-[10px] font-semibold mt-0.5" style={{ color: "#627789" }}>
                        ${bundlePrice.usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center px-5 py-2" style={{ background: "#eef3f6", borderBottom: "1px solid #e2eaef" }}>
                    <span className="flex-1" style={{ fontFamily: "'Inter', sans-serif", fontSize: "10px", fontWeight: 700, color: "#56697a", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                      Sub-Area
                    </span>
                    <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "10px", fontWeight: 700, color: "#56697a", textTransform: "uppercase", letterSpacing: "0.1em", width: "60px", textAlign: "center" }}>
                      Done %
                    </span>
                    <span style={{ fontFamily: "'Inter', sans-serif", fontSize: "10px", fontWeight: 700, color: "#56697a", textTransform: "uppercase", letterSpacing: "0.1em", width: "72px", textAlign: "right" }}>
                      Price
                    </span>
                  </div>

                  <div className="flex flex-col py-1">
                    {region.subAreas.map((sa) => {
                      const key = `${region.id}__${sa.id}`;
                      const pct = isBundleSelected ? 0 : selections[key] ?? UNSELECTED;
                      const priceObj = calculateAreaPrice(sa, pct);
                      const isActive = isBundleSelected || pct !== UNSELECTED;

                      return (
                        <div key={sa.id} className="flex items-center px-5 py-2.5 hover:bg-[#eef3f6] transition-colors">
                          <span className="flex-1" style={{ fontFamily: "'Inter', sans-serif", fontSize: "14px", fontWeight: isActive ? 600 : 500, color: isActive ? "#17222c" : "#5c7284" }}>
                            {sa.name}
                          </span>
                          <div
                            className="flex items-center rounded-lg overflow-hidden bg-white shrink-0 focus-within:outline focus-within:outline-2 focus-within:outline-[#4d7a99]"
                            style={{ width: "64px", border: isActive ? "1px solid #4d7a99" : "1px solid #cfdce4", transition: "all 0.2s ease" }}
                          >
                            <input
                              type="number"
                              aria-label={`${region.name}, ${sa.name} percent already explored`}
                              min={0}
                              max={100}
                              step={1}
                              disabled={isBundleSelected}
                              value={pct === UNSELECTED ? "" : pct}
                              placeholder="–"
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  onChange(key, UNSELECTED);
                                  return;
                                }
                                onChange(key, Math.min(100, Math.max(0, parseInt(raw, 10) || 0)));
                              }}
                              onFocus={(e) => e.target.select()}
                              className="w-full text-center py-1.5 outline-none font-mono text-[14px] font-bold bg-transparent"
                              style={{ color: isActive ? "#17222c" : "#56697a", MozAppearance: "textfield" }}
                            />
                            <span className="font-mono text-[12px] font-bold pr-1.5 select-none" style={{ color: isActive ? "#4d7a99" : "#627789" }}>
                              %
                            </span>
                          </div>
                          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "14px", fontWeight: 700, color: isActive ? "#4d7a99" : "#627789", width: "72px", textAlign: "right" }}>
                            {isActive ? `₱${priceObj.php.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between px-5 py-3 border-t bg-white" style={{ borderColor: "#e2eaef" }}>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        id={`compass-${region.id}`}
                        checked={hasNoCompass}
                        onChange={() => onToggleCompass(region.id)}
                        className="w-4 h-4 rounded cursor-pointer"
                        style={{ accentColor: "#4d7a99" }}
                      />
                      <label htmlFor={`compass-${region.id}`} className="text-[13px] font-medium cursor-pointer select-none" style={{ color: "#5c7284" }}>
                        Client has no compass <span className="font-mono font-bold ml-1" style={{ color: "#4d7a99" }}>(+₱60 / $1.60)</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center px-5 py-3" style={{ borderTop: "1px solid #e2eaef", background: "#eef3f6" }}>
                    <span className="flex-1" style={{ fontFamily: "'Inter', sans-serif", fontSize: "11px", fontWeight: 800, color: "#5c7284", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                      {isBundleSelected ? "Bundle Subtotal" : "Region Subtotal"}
                    </span>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "16px", fontWeight: 800, color: hasData ? "#4d7a99" : "#627789" }}>
                      ₱{finalRegionPhp.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}