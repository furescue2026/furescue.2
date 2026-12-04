"use client";

import { ArrowUpRight, Flame, Map as MapIcon, X } from "lucide-react";
import { useMemo, useState } from "react";

import { RescuesMap } from "@/components/admin/rescues/rescues-map";
import {
  REPORT_STATUS_ORDER,
  formatClock,
  humanize,
  reportStatusMeta,
  urgencyMeta,
} from "@/components/admin/rescues/rescues-utils";
import type {
  ReportStatus,
  ReportStatusCounts,
  RescuerMapMarkerRow,
} from "@furescue/core";

type StatusFilter = "all" | ReportStatus;
type View = "map" | "heat";

const STATUS_FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "All" },
  ...REPORT_STATUS_ORDER.map((status) => ({
    id: status,
    label: reportStatusMeta(status).label,
  })),
];

function countReports(reports: readonly RescuerMapMarkerRow[]): ReportStatusCounts {
  const counts = {
    total: reports.length,
    submitted: 0,
    verified: 0,
    assigned: 0,
    in_progress: 0,
    rescued: 0,
    unable_to_locate: 0,
    rejected: 0,
    closed: 0,
  } satisfies ReportStatusCounts;

  for (const report of reports) counts[report.reportStatus] += 1;
  return counts;
}

export function RescuerExploreMap({ reports }: { reports: RescuerMapMarkerRow[] }) {
  const [view, setView] = useState<View>("map");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const counts = useMemo(() => countReports(reports), [reports]);
  const visible = useMemo(
    () =>
      filter === "all"
        ? reports
        : reports.filter((report) => report.reportStatus === filter),
    [reports, filter],
  );
  const selected =
    visible.find((report) => report.reportId === selectedId) ?? null;
  const hotspotCount = useMemo(() => {
    const cells = new Set<string>();
    for (const report of visible) {
      cells.add(
        `${Math.round(report.latitude / 0.0035)}:${Math.round(report.longitude / 0.0035)}`,
      );
    }
    return cells.size;
  }, [visible]);

  return (
    <div className="mt-5 flex flex-col gap-3">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-on-hover">
        {STATUS_FILTERS.map((item) => {
          const active = filter === item.id;
          const pin =
            item.id === "all" ? "#10241A" : reportStatusMeta(item.id).pin;
          const count =
            item.id === "all" ? counts.total : counts[item.id];

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setFilter(item.id);
                setSelectedId(null);
              }}
              aria-pressed={active}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.75rem] font-medium transition-colors ${
                active
                  ? "border-moss bg-moss text-white"
                  : "border-ink/[0.08] bg-white text-ink/65 hover:border-ink/20 hover:text-ink"
              }`}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: active ? "#fff" : pin }}
              />
              {item.label}
              <span
                className={`tabular-nums ${active ? "text-white/60" : "text-ink/35"}`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <section className="relative isolate overflow-hidden rounded-2xl border border-ink/[0.08] bg-white shadow-[0_18px_40px_-32px_rgba(6,32,20,0.5)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/[0.07] px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-ink/45">
              {view === "map" ? "Report map" : "Report density"}
            </h2>
            <span className="font-mono text-[0.75rem] text-ink/35">
              {visible.length}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-full border border-ink/[0.08] bg-ink/[0.02] p-0.5">
            <button
              type="button"
              onClick={() => setView("map")}
              aria-pressed={view === "map"}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-medium transition-colors ${
                view === "map"
                  ? "bg-moss text-white"
                  : "text-ink/55 hover:text-ink"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" strokeWidth={1.9} />
              Dots
            </button>
            <button
              type="button"
              onClick={() => setView("heat")}
              aria-pressed={view === "heat"}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-medium transition-colors ${
                view === "heat"
                  ? "bg-moss text-white"
                  : "text-ink/55 hover:text-ink"
              }`}
            >
              <Flame className="h-3.5 w-3.5" strokeWidth={1.9} />
              Heatmap
            </button>
          </div>
        </div>

        <div className="relative h-[68dvh] min-h-[460px]">
          <RescuesMap
            reports={visible}
            counts={counts}
            mode={view}
            selectedId={selectedId}
            onSelect={(reportId) =>
              setSelectedId((current) =>
                current === reportId ? null : reportId,
              )
            }
          />

          {selected && (
            <ReportCard
              report={selected}
              onClose={() => setSelectedId(null)}
            />
          )}

          {!selected && view === "heat" && (
            <div className="pointer-events-none absolute bottom-3 left-3 z-[500] max-w-[16rem] rounded-xl border border-ink/[0.08] bg-white/95 px-3.5 py-3 shadow-[0_10px_30px_-18px_rgba(6,32,20,0.45)] backdrop-blur-sm">
              <p className="text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
                Report density
              </p>
              <p className="mt-1 text-[0.75rem] text-ink/55">
                {hotspotCount} {hotspotCount === 1 ? "spot" : "spots"} ·{" "}
                {visible.length} reports
              </p>
              <p className="mt-1.5 text-[0.75rem] leading-relaxed text-ink/40">
                Colour and movement show how many reports share one spot, not
                how severe they are.
              </p>
            </div>
          )}
        </div>
      </section>

      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-ink/35">
        <span>Every report is mapped, including unverified submissions.</span>
        <span>Tap a dot or a hotspot for report details.</span>
      </p>
    </div>
  );
}

function ReportCard({
  report,
  onClose,
}: {
  report: RescuerMapMarkerRow;
  onClose: () => void;
}) {
  const meta = reportStatusMeta(report.reportStatus);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${report.latitude},${report.longitude}`;

  return (
    <div className="absolute inset-x-3 bottom-3 z-[600] rounded-2xl border border-ink/[0.08] bg-white/95 p-4 shadow-[0_18px_40px_-20px_rgba(6,32,20,0.55)] backdrop-blur-sm sm:inset-x-auto sm:left-3 sm:max-w-sm">
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: meta.pin }}
        />
        <p className="font-mono text-[0.75rem] tracking-wide text-ink/50">
          {report.reportCode}
        </p>
        <span
          className="rounded-full border px-2 py-0.5 text-[0.75rem] font-semibold uppercase tracking-[0.08em]"
          style={{
            color: meta.pin,
            borderColor: `${meta.pin}55`,
            backgroundColor: `${meta.pin}1f`,
          }}
        >
          {meta.label}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close report details"
          className="ml-auto grid h-6 w-6 place-items-center rounded-full bg-ink/[0.05] text-ink/45 transition-colors hover:bg-ink/[0.09] hover:text-ink/70"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>

      <p className="mt-2 line-clamp-2 text-[0.875rem] font-medium text-ink">
        {report.description}
      </p>

      <p className="mt-1.5 text-[0.75rem] leading-relaxed text-ink/50">
        {urgencyMeta(report.urgencyLevel).label} urgency ·{" "}
        {humanize(report.species)} · {humanize(report.reportType)}
        <br />
        {report.barangay ?? "Unmapped"}
        {report.locationLandmark ? ` · ${report.locationLandmark}` : ""}
      </p>

      <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-ink/[0.035] px-3 py-2.5">
        <Fact label="Reporter" value={report.reporter} />
        <Fact
          label="Rescuer"
          value={report.rescuer?.fullName ?? "Unassigned"}
          align="right"
        />
        <Fact
          label="Rescue"
          value={
            report.assignmentStatus
              ? humanize(report.assignmentStatus)
              : "Not dispatched"
          }
        />
        <Fact
          label="Submitted"
          value={formatClock(report.submittedAt)}
          align="right"
        />
      </dl>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <p className="min-w-0 truncate font-mono text-[0.75rem] text-ink/40">
          {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}
        </p>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-[0.75rem] font-medium text-clay transition-colors hover:text-moss"
        >
          Open in Maps
          <ArrowUpRight className="h-3 w-3" strokeWidth={2} />
        </a>
      </div>
    </div>
  );
}

function Fact({
  label,
  value,
  align = "left",
}: {
  label: string;
  value: string;
  align?: "left" | "right";
}) {
  return (
    <div className={align === "right" ? "min-w-0 text-right" : "min-w-0"}>
      <dt className="text-[0.75rem] font-medium uppercase tracking-[0.08em] text-ink/35">
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-[0.75rem] font-medium text-ink/75">
        {value}
      </dd>
    </div>
  );
}
