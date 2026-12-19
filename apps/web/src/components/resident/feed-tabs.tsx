"use client";

import { useState, type ReactNode } from "react";

type FeedTab = "feed" | "report" | "adoption";

const TABS: Array<{ value: FeedTab; label: string }> = [
  { value: "feed", label: "Feed" },
  { value: "report", label: "Report" },
  { value: "adoption", label: "Adoption" },
];

export function ResidentFeedTabs({
  feed,
  report,
  adoption,
  counts,
}: {
  feed: ReactNode;
  report: ReactNode;
  adoption: ReactNode;
  counts: Record<FeedTab, number>;
}) {
  const [active, setActive] = useState<FeedTab>("feed");

  return (
    <div>
      <div
        role="tablist"
        aria-label="Resident feed filters"
        className="mb-4 flex flex-wrap items-center gap-2"
      >
        {TABS.map((tab) => {
          const selected = active === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`resident-feed-panel-${tab.value}`}
              onClick={() => setActive(tab.value)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[0.75rem] font-medium transition-colors ${
                selected
                  ? "border-ink bg-ink text-paper"
                  : "border-ink/12 bg-white text-ink/60 hover:border-ink/25 hover:text-ink"
              }`}
            >
              {tab.label}
              <span
                className={`tabular-nums ${
                  selected ? "text-paper/60" : "text-ink/35"
                }`}
              >
                {counts[tab.value]}
              </span>
            </button>
          );
        })}
      </div>

      {TABS.map((tab) => (
        <div
          key={tab.value}
          id={`resident-feed-panel-${tab.value}`}
          role="tabpanel"
          className={active === tab.value ? undefined : "hidden"}
        >
          {tab.value === "feed"
            ? feed
            : tab.value === "report"
              ? report
              : adoption}
        </div>
      ))}
    </div>
  );
}
