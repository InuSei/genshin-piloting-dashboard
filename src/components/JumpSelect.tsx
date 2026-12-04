import { useEffect, useRef, useState } from "react";

interface JumpGroup {
  label: string;
  sections: { id: string; label: string }[];
}

interface JumpService {
  id: string;
  name: string;
  groups?: { name: string }[];
}

export function sectionId(serviceId: string, groupIndex = 0) {
  return `sec-${serviceId}-${groupIndex}`;
}

export function serviceJumpGroups(services: JumpService[]): JumpGroup[] {
  return services.map((service) => ({
    label: service.name,
    sections: service.groups
      ? service.groups.map((group, gi) => ({ id: sectionId(service.id, gi), label: group.name }))
      : [{ id: sectionId(service.id), label: service.name }],
  }));
}

// Pinned dropdown for long lists: shows the section being read and jumps to another one.
// Each section element needs the matching id and a scroll-mt-* class that clears the pinned bar.
export function JumpSelect({ groups, className = "" }: { groups: JumpGroup[]; className?: string }) {
  const [current, setCurrent] = useState("");
  const jumpedAt = useRef(0);
  const ids = groups.flatMap((group) => group.sections.map((section) => section.id));
  const idKey = ids.join("|");

  useEffect(() => {
    const update = () => {
      // a section near the page end can't scroll all the way up; keep showing what was picked
      if (performance.now() - jumpedAt.current < 500) return;
      const main = document.querySelector("main");
      const scrollTop = main && getComputedStyle(main).overflowY === "auto" ? main.getBoundingClientRect().top : 0;
      let best = "";
      let bestTop = -Infinity;
      let firstLeft: number | null = null;
      for (const id of idKey.split("|")) {
        const el = document.getElementById(id);
        if (!el) continue;
        const { top, left } = el.getBoundingClientRect();
        firstLeft ??= left;
        // side-by-side columns show several sections at once, so no single one is "current"
        if (Math.abs(left - firstLeft) > 100) {
          setCurrent("");
          return;
        }
        const limit = scrollTop + parseFloat(getComputedStyle(el).scrollMarginTop) + 8;
        if (top <= limit && top > bestTop) {
          best = id;
          bestTop = top;
        }
      }
      setCurrent(best);
    };
    const frame = requestAnimationFrame(update);
    // capture: on desktop the calculator scrolls inside <main>, and scroll events don't bubble
    window.addEventListener("scroll", update, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update, { capture: true });
    };
  }, [idKey]);

  if (ids.length < 4) return null;

  return (
    <div className={className}>
      <select
        aria-label="Jump to section"
        value={ids.includes(current) ? current : ""}
        onChange={(e) => {
          const id = e.target.value;
          if (!id) return;
          jumpedAt.current = performance.now();
          setCurrent(id);
          document.getElementById(id)?.scrollIntoView();
        }}
        className="w-full sm:w-80 px-3 py-2 rounded-xl text-[13px] font-semibold cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8fb8d1]"
        style={{ background: "#eef3f6", border: "1px solid #cfdce4", color: "#17222c", fontFamily: "'Inter', sans-serif" }}
      >
        <option value="">Jump to section…</option>
        {groups.flatMap((group) =>
          group.sections.map((section) => (
            <option key={section.id} value={section.id}>
              {groups.length === 1 || group.label === section.label ? section.label : `${group.label} · ${section.label}`}
            </option>
          ))
        )}
      </select>
    </div>
  );
}
