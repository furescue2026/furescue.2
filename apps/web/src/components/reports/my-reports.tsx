"use client";

import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Clock3,
  MapPin,
  PawPrint,
  Plus,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type ReportStatus =
  | "submitted"
  | "verified"
  | "assigned"
  | "in_progress"
  | "rescued"
  | "unable_to_locate"
  | "rejected"
  | "closed";

interface Person {
  id: string;
  name: string;
  phoneNumber?: string | null;
}

interface ReportHistoryEntry {
  status: string;
  previousStatus: string | null;
  remarks: string | null;
  changedAt: string;
  changedBy: Person | null;
}

interface MyReport {
  id: string;
  reportCode: string;
  reportType: string;
  species: string;
  urgencyLevel: string;
  status: ReportStatus;
  description: string;
  animalCount: number;
  submittedAt: string;
  barangay: string | null;
  locationLandmark: string | null;
  latitude: number;
  longitude: number;
  media: Array<{ fileUrl: string }>;
  verifiedAt: string | null;
  verifier: Person | null;
  latestUpdate: {
    status: string;
    remarks: string | null;
    changedAt: string;
  } | null;
  statusHistory: ReportHistoryEntry[];
  assignment: {
    id: string;
    status: string;
    assignedAt: string;
    acceptedAt: string | null;
    arrivedAt: string | null;
    completedAt: string | null;
    outcomeNotes: string | null;
    animalsRescued: number | null;
    rescuer: Person | null;
  } | null;
}

const STATUS_TONES: Record<string, BadgeTone> = {
  submitted: "pending",
  verified: "info",
  assigned: "progress",
  in_progress: "progress",
  rescued: "success",
  unable_to_locate: "warning",
  rejected: "danger",
  closed: "neutral",
};

const STATUS_BARS: Record<string, string> = {
  submitted: "bg-[#c4791b]",
  verified: "bg-[#3b7ea1]",
  assigned: "bg-clay",
  in_progress: "bg-clay",
  rescued: "bg-moss",
  unable_to_locate: "bg-[#c4791b]",
  rejected: "bg-[#b4462f]",
  closed: "bg-ink/30",
};

const URGENCY_TONES: Record<string, BadgeTone> = {
  low: "neutral",
  medium: "info",
  high: "warning",
  critical: "danger",
};

const FILTERS: Array<{ value: string; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "rescued", label: "Rescued" },
  { value: "closed", label: "Closed" },
];

function statusLabel(status: string) {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function speciesLabel(species: string) {
  if (species === "unknown") return "Animal";
  return species.charAt(0).toUpperCase() + species.slice(1);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function matchesFilter(report: MyReport, filter: string) {
  if (filter === "all") return true;
  if (filter === "open") {
    return ["submitted", "verified", "assigned", "in_progress"].includes(
      report.status,
    );
  }
  if (filter === "rescued") return report.status === "rescued";
  return ["closed", "unable_to_locate", "rejected"].includes(report.status);
}

export function MyReports() {
  const [reports, setReports] = useState<MyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let active = true;

    fetch("/api/reports/mine")
      .then((response) => response.json())
      .then((json) => {
        if (!active) return;
        if (!json?.ok) {
          throw new Error(json?.error?.message ?? "Could not load your reports");
        }
        setReports(json.data.reports as MyReport[]);
      })
      .catch((cause) => {
        if (!active) return;
        setError(
          cause instanceof Error ? cause.message : "Could not load your reports",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(
    () => ({
      all: reports.length,
      open: reports.filter((report) => matchesFilter(report, "open")).length,
      rescued: reports.filter((report) => matchesFilter(report, "rescued"))
        .length,
      closed: reports.filter((report) => matchesFilter(report, "closed")).length,
    }),
    [reports],
  );

  const visible = reports.filter((report) => matchesFilter(report, filter));

  if (loading) {
    return (
      <div className="mt-6 space-y-5" aria-busy="true" aria-live="polite">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2E1C] via-[#124a2c] to-[#165B37] p-5 sm:p-6">
          <div className="h-2.5 w-28 animate-pulse rounded bg-white/15" />
          <div className="mt-3 h-9 w-40 animate-pulse rounded bg-white/20" />
          <div className="mt-2 h-3 w-[min(46ch,80%)] animate-pulse rounded bg-white/10" />
          <div className="mt-5 grid grid-cols-3 gap-2.5">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="h-[68px] animate-pulse rounded-2xl bg-white/[0.07] ring-1 ring-inset ring-white/10"
              />
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-8 w-24 animate-pulse rounded-full border border-ink/10 bg-white"
            />
          ))}
        </div>

        <ul className="space-y-3">
          {Array.from({ length: 3 }, (_, index) => (
            <li
              key={index}
              className="overflow-hidden rounded-2xl border border-ink/[0.07] bg-white"
            >
              <div className="flex items-start gap-3.5 px-4 py-4 sm:px-5">
                <div className="h-14 w-14 shrink-0 animate-pulse rounded-xl bg-ink/[0.06]" />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="h-3 w-2/5 animate-pulse rounded bg-ink/[0.06]" />
                  <div className="h-2.5 w-1/3 animate-pulse rounded bg-ink/[0.05]" />
                  <div className="h-2.5 w-3/5 animate-pulse rounded bg-ink/[0.04]" />
                </div>
                <div className="h-6 w-20 animate-pulse rounded-full bg-ink/[0.06]" />
              </div>
            </li>
          ))}
        </ul>
        <span className="sr-only">Loading your reports</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-8 rounded-2xl border border-dashed border-[#B4462F]/30 bg-[#B4462F]/[0.04] px-5 py-6">
        <p className="text-[0.875rem] font-medium text-[#8f3422]">{error}</p>
        <p className="mt-1 text-[0.75rem] text-ink/50">
          Refresh the page to try again.
        </p>
      </div>
    );
  }

  if (reports.length === 0) {
    return (
      <div className="mt-6">
        <ReportsBanner counts={counts} />
        <div className="mt-5 rounded-3xl border border-dashed border-ink/15 bg-white/60 px-6 py-14 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-moss/[0.08] text-moss">
            <PawPrint className="h-6 w-6" strokeWidth={1.8} />
          </span>
          <p className="mt-4 font-display text-xl tracking-[-0.02em] text-ink">
            No reports yet
          </p>
          <p className="mx-auto mt-1.5 max-w-[42ch] text-[0.8125rem] leading-relaxed text-ink/50">
            When you report a stray, injured, or abandoned animal, it will show
            up here with its verification and rescue progress.
          </p>
          <Link href="/report" className="mt-4 inline-flex">
            <Button size="md">
              <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
              Report an animal
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <ReportsBanner counts={counts} />

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {FILTERS.map((option) => {
          const active = filter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[0.75rem] font-medium transition-colors ${
                active
                  ? "border-[#165B37] bg-[#165B37] text-paper shadow-[0_8px_18px_-12px_rgba(22,91,55,0.8)]"
                  : "border-ink/12 bg-white text-ink/60 hover:border-ink/25 hover:text-ink"
              }`}
            >
              {option.label}
              <span
                className={`tabular-nums ${
                  active ? "text-paper/60" : "text-ink/35"
                }`}
              >
                {counts[option.value as keyof typeof counts]}
              </span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="mt-8 text-[0.8125rem] text-ink/50">
          No reports in this view.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visible.map((report) => (
            <ReportCard key={report.id} report={report} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ReportsBanner({
  counts,
}: {
  counts: { all: number; open: number; rescued: number; closed: number };
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2E1C] via-[#124a2c] to-[#165B37] p-5 text-paper shadow-[0_28px_60px_-40px_rgba(11,46,28,0.85)] sm:p-6">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#7CC79A]/15 blur-[2px]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-[#7CC79A]/10"
      />

      <div className="relative flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="flex items-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-[#A9D8BB]">
            <span aria-hidden="true" className="h-px w-6 bg-[#A9D8BB]/60" />
            Rescue activity
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-[2.75rem] leading-none tracking-[-0.04em]">
              {counts.all}
            </span>
            <span className="text-[0.8125rem] text-paper/55">
              {counts.all === 1 ? "report filed" : "reports filed"}
            </span>
          </div>
          <p className="mt-1.5 max-w-[46ch] text-[0.8125rem] leading-relaxed text-paper/60">
            Every case you submit is verified by the City Vet, then assigned to a
            rescuer.
          </p>
        </div>

        <Link
          href="/report"
          className="group inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-4 text-[0.75rem] font-semibold text-paper ring-1 ring-inset ring-white/15 transition-colors hover:bg-white/15"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
          New report
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      </div>

      <div className="relative mt-5 grid grid-cols-3 gap-2.5">
        <BannerStat
          label="Open"
          value={counts.open}
          icon={<Clock3 className="h-3.5 w-3.5" strokeWidth={2} />}
        />
        <BannerStat
          label="Rescued"
          value={counts.rescued}
          icon={<ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />}
        />
        <BannerStat
          label="Closed"
          value={counts.closed}
          icon={<PawPrint className="h-3.5 w-3.5" strokeWidth={2} />}
        />
      </div>
    </section>
  );
}

function BannerStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white/[0.07] px-3.5 py-3 ring-1 ring-inset ring-white/10">
      <span className="flex items-center gap-1.5 text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-[#A9D8BB]">
        {icon}
        {label}
      </span>
      <p className="mt-1 font-display text-xl leading-none tabular-nums">
        {value}
      </p>
    </div>
  );
}

function ReportCard({ report }: { report: MyReport }) {
  const [open, setOpen] = useState(false);
  const photo = report.media[0]?.fileUrl ?? null;

  return (
    <li className="group relative overflow-hidden rounded-2xl border border-ink/[0.07] bg-white shadow-[0_1px_2px_rgba(16,36,26,0.04)] transition-all hover:border-ink/12 hover:shadow-[0_18px_36px_-28px_rgba(16,36,26,0.4)]">
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1 ${
          STATUS_BARS[report.status] ?? "bg-ink/20"
        }`}
      />

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-start gap-3.5 px-4 py-4 pl-5 text-left transition-colors hover:bg-ink/[0.012] sm:px-5 sm:pl-6"
      >
        <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-ink/[0.06] ring-1 ring-inset ring-ink/5">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="grid h-full w-full place-items-center text-ink/30">
              <PawPrint className="h-5 w-5" strokeWidth={1.7} />
            </span>
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[0.9375rem] font-semibold text-ink">
              {statusLabel(report.reportType)} · {speciesLabel(report.species)}
              {report.animalCount > 1 ? ` (${report.animalCount})` : ""}
            </p>
            <Badge
              tone={URGENCY_TONES[report.urgencyLevel] ?? "neutral"}
              surface="light"
            >
              {statusLabel(report.urgencyLevel)}
            </Badge>
          </div>

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.75rem] text-ink/50">
            <span className="rounded-md bg-ink/[0.04] px-1.5 py-0.5 font-mono text-[0.75rem] tracking-wide text-ink/60">
              {report.reportCode}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" strokeWidth={1.9} />
              {report.barangay ?? "Mati City"}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3 w-3" strokeWidth={1.9} />
              {formatDate(report.submittedAt)}
            </span>
          </p>

          {report.latestUpdate?.remarks && (
            <p className="mt-1.5 line-clamp-1 text-[0.75rem] leading-relaxed text-ink/45">
              {report.latestUpdate.remarks}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2.5 self-center">
          <Badge tone={STATUS_TONES[report.status] ?? "neutral"} surface="light">
            {statusLabel(report.status)}
          </Badge>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-ink/[0.04] text-ink/45 transition-colors group-hover:bg-ink/[0.07] group-hover:text-ink">
            <ChevronDown
              className={`h-4 w-4 transition-transform ${
                open ? "rotate-180" : ""
              }`}
              strokeWidth={2}
            />
          </span>
        </div>
      </button>

      {open && (
        <div className="border-t border-ink/[0.06] bg-[#faf9f6] px-4 pb-5 pt-4 pl-5 sm:px-5 sm:pl-6">
          <p className="text-[0.8125rem] leading-relaxed text-ink/65">
            {report.description}
          </p>

          {report.media.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {report.media.slice(1).map((item) => (
                <span
                  key={item.fileUrl}
                  className="h-16 w-16 overflow-hidden rounded-lg border border-ink/10 bg-ink/[0.04]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.fileUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </span>
              ))}
            </div>
          )}

          <dl className="mt-4 grid gap-2 rounded-xl border border-ink/[0.06] bg-white px-3.5 py-3 sm:grid-cols-2">
            {report.locationLandmark && (
              <Detail label="Landmark" value={report.locationLandmark} />
            )}
            <Detail
              label="Coordinates"
              value={`${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}`}
            />
            {report.verifier && (
              <>
                <Detail
                  label="Verified by"
                  value={`${report.verifier.name}${
                    report.verifiedAt ? ` · ${formatDate(report.verifiedAt)}` : ""
                  }`}
                />
                <Detail
                  label="Admin number"
                  value={report.verifier.phoneNumber ?? "Not provided"}
                />
              </>
            )}
            {report.assignment?.rescuer && (
              <>
                <Detail
                  label="Rescuer"
                  value={`${report.assignment.rescuer.name} · ${statusLabel(
                    report.assignment.status,
                  )}`}
                />
                <Detail
                  label="Rescuer number"
                  value={report.assignment.rescuer.phoneNumber ?? "Not provided"}
                />
              </>
            )}
          </dl>

          {report.statusHistory.length > 0 && (
            <div className="mt-5">
              <p className="text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
                Case timeline
              </p>
              <ol className="mt-2.5 space-y-3 border-l border-ink/10 pl-4">
                {report.statusHistory.map((entry, index) => (
                  <li key={`${entry.changedAt}-${index}`} className="relative">
                    <span className="absolute -left-[1.33rem] top-1 h-2 w-2 rounded-full bg-clay ring-4 ring-[#faf9f6]" />
                    <p className="text-[0.8125rem] font-medium text-ink">
                      {statusLabel(entry.status)}
                    </p>
                    {entry.remarks && (
                      <p className="mt-0.5 text-[0.75rem] leading-relaxed text-ink/55">
                        {entry.remarks}
                      </p>
                    )}
                    <p className="mt-0.5 flex items-center gap-1 text-[0.75rem] text-ink/40">
                      <CalendarDays className="h-3 w-3" strokeWidth={1.9} />
                      {formatDateTime(entry.changedAt)}
                      {entry.changedBy && (
                        <>
                          <span aria-hidden="true">·</span>
                          <UserRound className="h-3 w-3" strokeWidth={1.9} />
                          {entry.changedBy.name}
                        </>
                      )}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {report.assignment?.outcomeNotes && (
            <div className="mt-4 rounded-xl bg-moss/[0.06] px-3.5 py-3">
              <p className="text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-moss">
                Rescue notes
              </p>
              <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink/65">
                {report.assignment.outcomeNotes}
              </p>
              {report.assignment.animalsRescued != null && (
                <p className="mt-1 text-[0.75rem] text-ink/45">
                  {report.assignment.animalsRescued} animal
                  {report.assignment.animalsRescued === 1 ? "" : "s"} rescued
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[0.75rem] font-medium uppercase tracking-[0.1em] text-ink/40">
        {label}
      </dt>
      <dd className="mt-0.5 text-[0.8125rem] text-ink/70">{value}</dd>
    </div>
  );
}
