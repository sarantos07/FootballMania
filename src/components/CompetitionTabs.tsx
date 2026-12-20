"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

/** Tabs, one per competition; a single competition shows its panel alone. */
export function CompetitionTabs({ label, tabs }: { label: string; tabs: Array<{ key: string; label: ReactNode; panel: ReactNode }> }) {
  const [active, setActive] = useState(0);
  const id = useId();
  if (tabs.length === 1) return tabs[0].panel;

  function onKeyDown(e: KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + tabs.length) % tabs.length;
    setActive(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label={label} className="comp-tabs" onKeyDown={onKeyDown}>
        {tabs.map((tab, i) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === active}
            aria-controls={`${id}-panel-${i}`}
            tabIndex={i === active ? 0 : -1}
            className="comp-tab"
            onClick={() => setActive(i)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab, i) => (
        <div key={tab.key} role="tabpanel" id={`${id}-panel-${i}`} aria-labelledby={`${id}-tab-${i}`} hidden={i !== active}>
          {tab.panel}
        </div>
      ))}
    </>
  );
}
