// Either/or quests: the second already includes the first, so Select all must never charge for both.
const INCLUDED_IN: Record<string, string> = {
  wq_sum_1: "wq_sum_2", // Aranyaka / Aranyaka + book
  hsr_q_adv_no: "hsr_q_adv_jade", // Adventure without / with Jade
};

// The ids Select all has to flip: everything still unticked, or everything ticked once nothing is left to add.
export function selectAllToggles(
  items: { id: string; isQuantity?: boolean }[],
  selections: Record<string, number>
): { ids: string[]; allSelected: boolean } {
  const isOn = (id: string) => (selections[id] ?? 0) > 0;
  const fullerIds = new Set(Object.values(INCLUDED_IN));
  const checkboxes = items.filter((item) => !item.isQuantity);
  const missing = checkboxes.filter(
    ({ id }) => !isOn(id) && !fullerIds.has(id) && !isOn(INCLUDED_IN[id] ?? "")
  );
  const allSelected = missing.length === 0;
  return { allSelected, ids: (allSelected ? checkboxes.filter(({ id }) => isOn(id)) : missing).map(({ id }) => id) };
}
