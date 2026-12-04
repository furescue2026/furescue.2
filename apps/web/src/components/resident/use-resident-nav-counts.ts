"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

/** Badges cap at 9+ so the narrow sidebar stays readable. */
export const RESIDENT_BADGE_CAP = 9;
const POLL_MS = 20_000;
const SEEN_HREFS = ["/messages", "/reports", "/applications"] as const;

export type ResidentNavCounts = Record<string, number>;

function pageHrefFor(pathname: string): string | null {
  for (const href of SEEN_HREFS) {
    if (pathname === href || pathname.startsWith(`${href}/`)) return href;
  }
  return null;
}

// The sidebar and navbar both use this hook, so de-dupe the "seen" request
// when they mount for the same navigation.
let lastMarked = { path: "", at: 0 };

/**
 * Live badge counts for the resident navigation. Polls the resident endpoint,
 * refreshes when the tab becomes visible, and clears a badge as soon as the
 * user opens the page it points at.
 */
export function useResidentNavCounts(): ResidentNavCounts {
  const pathname = usePathname();
  const [counts, setCounts] = useState<ResidentNavCounts>({});

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/resident/nav-counts", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const payload = (await response.json()) as {
        data?: { counts?: ResidentNavCounts };
      };
      if (payload.data?.counts) setCounts(payload.data.counts);
    } catch {
      // Badges are an enhancement; keep the last known counts.
    }
  }, []);

  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === "visible") void refresh();
    }

    void refresh();
    const timer = window.setInterval(() => void refresh(), POLL_MS);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refresh]);

  const href = pageHrefFor(pathname);

  useEffect(() => {
    if (!href) return;
    if (lastMarked.path === pathname && Date.now() - lastMarked.at < 1_000) {
      return;
    }
    lastMarked = { path: pathname, at: Date.now() };

    setCounts((current) => ({ ...current, [href]: 0 }));

    void (async () => {
      try {
        await fetch("/api/resident/nav-counts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ href }),
        });
      } finally {
        void refresh();
      }
    })();
  }, [href, pathname, refresh]);

  return counts;
}
