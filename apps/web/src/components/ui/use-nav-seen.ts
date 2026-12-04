"use client";

import { useEffect, useState } from "react";

const STORAGE_PREFIX = "furescue:nav-seen";

function readSeen(scope: string): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}:${scope}`);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeSeen(scope: string, seen: Record<string, number>) {
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}:${scope}`,
      JSON.stringify(seen),
    );
  } catch {
    // Badges are an enhancement; keep the in-memory baseline.
  }
}

/**
 * Clears a navigation badge when its page is opened and only counts activity
 * that arrives afterwards — the same behaviour as the resident sidebar.
 * Baselines are kept per browser so a refresh does not re-show old work, and
 * they reset when the old work is cleared so the next item shows as "1".
 */
export function useNavSeen(
  scope: string,
  counts: Record<string, number>,
  activeHref: string | null,
) {
  const [seen, setSeen] = useState<Record<string, number>>({});

  useEffect(() => {
    setSeen(readSeen(scope));
  }, [scope]);

  // Opening a page marks its current count as seen.
  useEffect(() => {
    if (!activeHref) return;

    const current = counts[activeHref] ?? 0;
    setSeen((previous) => {
      if (previous[activeHref] === current) return previous;
      const next = { ...previous, [activeHref]: current };
      writeSeen(scope, next);
      return next;
    });
  }, [activeHref, counts, scope]);

  // If the underlying work shrinks, lower the baseline so the next arrival
  // counts from zero instead of being swallowed by a stale high-water mark.
  useEffect(() => {
    setSeen((previous) => {
      let changed = false;
      const next = { ...previous };
      for (const [href, total] of Object.entries(counts)) {
        if (previous[href] !== undefined && total < previous[href]) {
          next[href] = total;
          changed = true;
        }
      }
      if (!changed) return previous;
      writeSeen(scope, next);
      return next;
    });
  }, [counts, scope]);

  return (href: string, total: number) =>
    Math.max(0, total - (seen[href] ?? 0));
}
