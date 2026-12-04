"use client";

import { useEffect, useMemo, useState } from "react";

import { Pagination } from "@/components/ui/pagination";

import { AnimalsConsole } from "./animals-console";
import { AnimalsSidebar, type AnimalsTab } from "./animals-sidebar";
import {
  AnimalsToolbar,
  EMPTY_ANIMAL_FILTERS,
  type AnimalFilters,
} from "./animals-toolbar";
import type { AnimalCounts, AnimalRow, RescueReportOption } from "./animals-types";

const PAGE_SIZE = 12;

function matchesQuery(animal: AnimalRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [
    animal.animalCode,
    animal.name ?? "",
    animal.description ?? "",
    animal.breedType,
    animal.colorMarkings ?? "",
    animal.microchipNo ?? "",
  ]
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

/** Which sidebar preset (if any) the current filters represent. */
function tabForFilters(filters: AnimalFilters): AnimalsTab {
  if (filters.listing === "pending_review" && !filters.lifecycle) return "pending_review";
  switch (filters.lifecycle) {
    case "under_care":
      return "in_care";
    case "available":
      return "available";
    case "adoption_pending":
      return "adoption_pending";
    case "adopted":
      return "adopted";
    default:
      return "all";
  }
}

function presetForTab(tab: AnimalsTab): Pick<AnimalFilters, "lifecycle" | "listing"> {
  switch (tab) {
    case "in_care":
      return { lifecycle: "under_care", listing: "" };
    case "available":
      return { lifecycle: "available", listing: "" };
    case "adoption_pending":
      return { lifecycle: "adoption_pending", listing: "" };
    case "adopted":
      return { lifecycle: "adopted", listing: "" };
    case "pending_review":
      return { lifecycle: "", listing: "pending_review" };
    default:
      return { lifecycle: "", listing: "" };
  }
}

interface AnimalsWorkbenchProps {
  animals: AnimalRow[];
  counts: AnimalCounts;
  rescueReports: RescueReportOption[];
  /** Opens this animal's drawer on load (from `/admin/animals?focus=…`). */
  initialFocusId?: string;
}

/**
 * Client-side animal registry. The full list arrives once from the server, so
 * the sidebar, filters, search, and pagination all resolve instantly in memory.
 */
export function AnimalsWorkbench({
  animals,
  counts,
  rescueReports,
  initialFocusId,
}: AnimalsWorkbenchProps) {
  const [filters, setFilters] = useState<AnimalFilters>(EMPTY_ANIMAL_FILTERS);
  const [page, setPage] = useState(1);
  const [overrides, setOverrides] = useState<Record<string, Partial<AnimalRow>>>({});
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());

  // Fresh server data replaces optimistic overrides.
  useEffect(() => {
    setOverrides({});
    setRemovedIds(new Set());
  }, [animals]);

  const merged = useMemo(
    () =>
      animals
        .filter((animal) => !removedIds.has(animal.id))
        .map((animal) =>
          overrides[animal.id] ? { ...animal, ...overrides[animal.id] } : animal,
        ),
    [animals, overrides, removedIds],
  );

  const filtered = useMemo(
    () =>
      merged.filter(
        (animal) =>
          (!filters.species || animal.species === filters.species) &&
          (!filters.sex || animal.sex === filters.sex) &&
          (!filters.size || animal.size === filters.size) &&
          (!filters.lifecycle || animal.lifecycleStatus === filters.lifecycle) &&
          (!filters.listing || animal.listingStatus === filters.listing) &&
          matchesQuery(animal, filters.q),
      ),
    [merged, filters],
  );

  const hasFilters = Object.values(filters).some(Boolean);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const first = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const last = Math.min(currentPage * PAGE_SIZE, filtered.length);
  const visible = filtered.slice(first === 0 ? 0 : first - 1, last);

  // A deep-linked animal may be outside the current page/filter; keep it in the
  // console list so its drawer can open on load.
  const focused = initialFocusId
    ? merged.find((animal) => animal.id === initialFocusId)
    : undefined;
  const consoleAnimals =
    focused && !visible.some((animal) => animal.id === focused.id)
      ? [focused, ...visible]
      : visible;

  function patch(next: Partial<AnimalFilters>) {
    setPage(1);
    setFilters((current) => ({ ...current, ...next }));
  }

  function applyPatch(id: string, changes: Partial<AnimalRow>) {
    setOverrides((current) => ({ ...current, [id]: { ...current[id], ...changes } }));
  }

  function applyRemove(id: string, removed: boolean) {
    setRemovedIds((current) => {
      const next = new Set(current);
      if (removed) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  return (
    <>
      <aside className="min-w-0 border-b border-ink/[0.07] bg-ink/[0.012] p-2.5 lg:border-b-0 lg:border-r">
        <AnimalsSidebar
          counts={counts}
          activeTab={tabForFilters(filters)}
          onSelect={(tab) => {
            setPage(1);
            setFilters((current) => ({ ...current, ...presetForTab(tab) }));
          }}
        />
      </aside>

      <div className="flex min-w-0 flex-col">
        <div className="border-b border-ink/[0.07] px-4 py-3.5">
          <AnimalsToolbar
            filters={filters}
            onChange={patch}
            onClear={() => {
              setPage(1);
              setFilters(EMPTY_ANIMAL_FILTERS);
            }}
          />
        </div>

        <AnimalsConsole
          animals={consoleAnimals}
          initialSelectedId={initialFocusId}
          hasFilters={hasFilters}
          rescueReports={rescueReports}
          onClearFilters={() => {
            setPage(1);
            setFilters(EMPTY_ANIMAL_FILTERS);
          }}
          onOptimisticPatch={applyPatch}
          onOptimisticRemove={applyRemove}
        />

        <Pagination
          page={currentPage}
          totalPages={totalPages}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          itemLabel="animals"
          onPageChange={setPage}
          className="flex-wrap border-t border-ink/[0.07] px-4 py-3"
        />
      </div>
    </>
  );
}
