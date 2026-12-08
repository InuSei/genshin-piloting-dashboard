import { useState, useCallback, useSyncExternalStore } from "react";
import { useStoredState } from "./useStoredState";
import { Header, GENSHIN_TABS } from "./components/Header";
import { ServiceList } from "./components/ServiceList";
import { ExplorationPanel } from "./components/ExplorationPanel";
import { ReceiptPanel, MobileTotalBar } from "./components/ReceiptPanel";
import {
  CATEGORIES,
  buildReceiptItems,
  resolveBundleSelection,
  PRIMO_PULL_UNITS,
  getPrimoResourceRate,
  type ServiceSelection,
} from "./data/services";
import {
  EXPLORATION_REGIONS,
  buildExplorationReceiptItems,
  isBillableProgress,
  type ExplorationBundles,
  type ExplorationSelections,
  UNSELECTED,
} from "./data/explorationRegions";
import {
  getPriceRevision,
  subscribeToPriceOverrides,
} from "./data/priceStorage";

export default function App() {
  useSyncExternalStore(subscribeToPriceOverrides, getPriceRevision, getPriceRevision);
  const [activeCategory, setActiveCategory] = useState<string>("maintenance");
  const [selections, setSelections] = useStoredState<ServiceSelection>("zb-genshin-selections", {});
  const [explorationSelections, setExplorationSelections] = useStoredState<ExplorationSelections>("zb-genshin-exploration", {});
  const [bundledRegions, setBundledRegions] = useStoredState<ExplorationBundles>("zb-genshin-bundles", {});
  const [clientName, setClientName] = useStoredState("zb-genshin-client", "");
  const [isFirstTimeClient, setIsFirstTimeClient] = useStoredState<boolean>("zb-genshin-first-time", false);
  const [rushFee, setRushFee] = useStoredState("zb-genshin-rush-fee", "");
  const [openRegions, setOpenRegions] = useState<Set<string>>(() => new Set());
  const [noCompassRegions, setNoCompassRegions] = useStoredState<Record<string, boolean>>("zb-genshin-no-compass", {});
  const [primoResourceLevel, setPrimoResourceLevel] = useStoredState<number>("zb-genshin-primo-level", 0);
  const handleToggleCheckbox = useCallback((serviceId: string) => {
    setSelections((prev) =>
      resolveBundleSelection(prev, serviceId, prev[serviceId] ? 0 : 1)
    );
  }, []);

  const handleQuantityChange = useCallback((serviceId: string, value: number) => {
    setSelections((prev) => resolveBundleSelection(prev, serviceId, value));
  }, []);

  const handleExplorationChange = useCallback((key: string, value: number) => {
    const regionId = key.split("__")[0];
    setBundledRegions((prev) => ({ ...prev, [regionId]: false }));
    setExplorationSelections((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleToggleBundle = useCallback((regionId: string) => {
    setBundledRegions((prev) => ({ ...prev, [regionId]: !prev[regionId] }));
  }, []);

  const handleToggleCompass = useCallback((regionId: string) => {
    setNoCompassRegions((prev) => ({
      ...prev,
      [regionId]: !prev[regionId],
    }));
  }, []);

  const handlePrimoResourceChange = useCallback((level: number) => {
    setPrimoResourceLevel(level);
  }, []);
  const handleClearAll = useCallback(() => {
    setSelections({});
    setExplorationSelections({});
    setBundledRegions({});
    setNoCompassRegions({});
    setPrimoResourceLevel(0);
    setIsFirstTimeClient(false);
    setRushFee("");
    setClientName("");
  }, []);

  const handleRemoveItem = useCallback((id: string) => {
    if (id.startsWith("exploration_bundle__")) {
      const regionId = id.replace("exploration_bundle__", "");
      setBundledRegions((prev) => ({ ...prev, [regionId]: false }));
      setExplorationSelections((prev) => {
        const next = { ...prev };
        for (const key of Object.keys(next)) {
          if (key.startsWith(`${regionId}__`)) delete next[key];
        }
        return next;
      });
      setNoCompassRegions((prev) => ({ ...prev, [regionId]: false }));
    } else if (id.includes("__")) {
      setExplorationSelections((prev) => ({ ...prev, [id]: UNSELECTED }));
    } else if (id.startsWith("compass_")) {
      const regionId = id.replace("compass_", "");
      setNoCompassRegions((prev) => ({ ...prev, [regionId]: false }));
    } else {
      setSelections((prev) => ({ ...prev, [id]: 0 }));
    }
  }, []);

  const currentCategory = CATEGORIES.find((c) => c.id === activeCategory)!;
  const serviceReceiptItems = buildReceiptItems(selections);
  const explorationReceiptItems = buildExplorationReceiptItems(
    explorationSelections,
    bundledRegions
  );

  const activeExplorationRegionIds = new Set<string>();
  for (const [key, progress] of Object.entries(explorationSelections)) {
    if (isBillableProgress(progress)) {
      const regionId = key.split("__")[0];
      activeExplorationRegionIds.add(regionId);
    }
  }
  for (const [regionId, selected] of Object.entries(bundledRegions)) {
    if (selected) activeExplorationRegionIds.add(regionId);
  }

  const compassSurchargeItems = EXPLORATION_REGIONS
    .filter((r) => noCompassRegions[r.id] && activeExplorationRegionIds.has(r.id))
    .map((r) => ({
      id: `compass_${r.id}`,
      categoryLabel: `World Exploration`,
      name: `${r.name} (No Compass)`,
      detail: "Surcharge",
      price: { php: 60, usd: 1.60 },
    }));

  // Resource level REPLACES the per-10-pull rate for Primo Hunt items
  // (Mid / High) instead of adding a surcharge on top of base pricing.
  const PRIMO_RESOURCE_LABELS: Record<number, string> = {
    1: "Mid Resource",
    2: "High Resource",
  };
  const primoResourceLabel = PRIMO_RESOURCE_LABELS[primoResourceLevel];
  const primoResourceRate = getPrimoResourceRate(primoResourceLevel);

  const serviceReceiptItemsWithResourceRate =
    primoResourceLabel && primoResourceRate
      ? serviceReceiptItems.map((item) => {
          const units = PRIMO_PULL_UNITS[item.id];
          if (!units) return item;
          return {
            ...item,
            detail: `${primoResourceLabel} rate — ${units} × 10 pulls`,
            price: { php: primoResourceRate.php * units, usd: primoResourceRate.usd * units },
          };
        })
      : serviceReceiptItems;

  const receiptItems = [...serviceReceiptItemsWithResourceRate, ...explorationReceiptItems, ...compassSurchargeItems];
  const cartCount = receiptItems.length;

  const tabCounts: Record<string, number> = {};
  for (const category of CATEGORIES) {
    const items = category.services.flatMap((s): { id: string }[] => s.groups?.flatMap((g) => g.items) ?? [s]);
    tabCounts[category.id] = items.filter((item) => (selections[item.id] ?? 0) > 0).length;
  }
  tabCounts.exploration = explorationReceiptItems.length + compassSurchargeItems.length;

  return (
    <div className="flex flex-col w-full min-h-screen lg:h-screen lg:overflow-hidden">
      <title>Genshin Calculator — ZBPS</title>
      <div className="shrink-0 relative z-50 sticky top-0 shadow-sm lg:shadow-none">
        <Header
          tabs={GENSHIN_TABS}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          cartCount={cartCount}
          tabCounts={tabCounts}
          game="genshin"
        />
      </div>

      <div className="flex flex-col lg:flex-row flex-1 relative z-10 lg:min-h-0">
        <main className="flex-1 lg:overflow-y-auto px-4 lg:px-6 py-6" style={{ minWidth: 0 }}>
          {activeCategory === "maintenance" && (
          <div
            className="w-full rounded-2xl overflow-hidden mb-6 relative"
            style={{
              border: "1px solid rgba(77, 122, 153, 0.25)",
              boxShadow: "0 12px 40px rgba(0, 0, 0, 0.45)",
            }}
          >
            <img
              src="/hero-banner.webp"
              width={1772}
              height={657}
              alt="Zapolyarny Bureau Piloting Services Banner"
              className="w-full h-auto block"
            />
          </div>
          )}

          {activeCategory === "exploration" ? (
            <ExplorationPanel
              selections={explorationSelections}
              onChange={handleExplorationChange}
              bundledRegions={bundledRegions}
              onToggleBundle={handleToggleBundle}
              noCompassRegions={noCompassRegions}
              onToggleCompass={handleToggleCompass}
              openRegions={openRegions}
              onOpenRegionsChange={setOpenRegions}
            />
          ) : (
            <ServiceList
              category={currentCategory}
              selections={selections}
              onToggleCheckbox={handleToggleCheckbox}
              onQuantityChange={handleQuantityChange}
              primoResourceLevel={primoResourceLevel}
              onPrimoResourceChange={handlePrimoResourceChange}
            />
          )}
        </main>

        <div id="receipt" className="w-full lg:w-[340px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white lg:h-full lg:overflow-hidden flex flex-col pb-14 lg:pb-0">
          <ReceiptPanel
            clientName={clientName}
            onClientNameChange={setClientName}
            items={receiptItems}
            onClearAll={handleClearAll}
            onRemoveItem={handleRemoveItem}
            isFirstTimeClient={isFirstTimeClient}
            onToggleFirstTimeClient={setIsFirstTimeClient}
            rushFee={rushFee}
            onRushFeeChange={setRushFee}
            explorationSelections={explorationSelections}
          />
        </div>
      </div>
      <MobileTotalBar items={receiptItems} isFirstTimeClient={isFirstTimeClient} rushFee={rushFee} />
    </div>
  );
}
