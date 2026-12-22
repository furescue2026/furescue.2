"use client";

import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  MapPin,
  PawPrint,
  ShieldAlert,
  Siren,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import {
  AnalyticsAreaChart,
  AnalyticsBarChart,
} from "@/components/admin/charts/analytics-charts";
import { AnimalPopulationCard } from "@/components/admin/charts/animal-population-card";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { DatePicker } from "@/components/ui/date-picker";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select } from "@/components/ui/select";
import { StatCard, type StatTone } from "@/components/ui/stat-card";
import { useToast } from "@/components/ui/toast";

import type {
  RescuerAnalyticsDto,
  RescuerAnalyticsRange,
} from "@furescue/core";

const RANGE_OPTIONS: Array<{ value: RescuerAnalyticsRange; label: string }> = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "12m", label: "12 months" },
  { value: "all", label: "All time" },
];

const STATUS_TONES: Record<string, BadgeTone> = {
  pending: "pending",
  accepted: "info",
  en_route: "progress",
  on_site: "progress",
  completed: "success",
  failed: "danger",
  declined: "neutral",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending offer",
  accepted: "Accepted",
  en_route: "En route",
  on_site: "On site",
  completed: "Completed",
  failed: "Failed",
  declined: "Declined",
};

const STATUS_COLORS: Record<string, string> = {
  "Pending offer": "#c99a4e",
  Accepted: "#3b7ea1",
  "En route": "#c4791b",
  "On site": "#1f7a4d",
  Completed: "#165b37",
  Failed: "#b4462f",
  Declined: "#5f7a6b",
};

const dateTime = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
});

const dateInput = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Manila",
});

function toDateInput(iso: string): string {
  return dateInput.format(new Date(iso));
}

function formatHours(value: number): string {
  if (value <= 0) return "—";
  if (value < 1) return `${Math.round(value * 60)}m`;
  if (value < 24) return `${value.toFixed(1)}h`;
  return `${(value / 24).toFixed(1)}d`;
}

function deltaHint(value: number, suffix = ""): string {
  if (value === 0) return "No change vs previous period";
  return `${value > 0 ? "+" : ""}${value}${suffix} vs previous period`;
}

function speciesLabel(species: string): string {
  if (species === "unknown") return "Unknown";
  return species.charAt(0).toUpperCase() + species.slice(1);
}

export function RescuerAnalyticsConsole({
  data,
}: {
  data: RescuerAnalyticsDto;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [from, setFrom] = useState(() => toDateInput(data.filters.from));
  const [to, setTo] = useState(() => toDateInput(data.filters.to));
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const custom = data.filters.custom;

  function go(params: URLSearchParams) {
    const query = params.toString();
    startTransition(() => {
      router.push(`/rescuer/analytics${query ? `?${query}` : ""}`);
    });
  }

  function applyRange(range: RescuerAnalyticsRange) {
    const params = new URLSearchParams();
    if (range !== "30d") params.set("range", range);
    go(params);
  }

  function applyCustom() {
    if (!from || !to) {
      setError("Choose both a start and an end date.");
      return;
    }
    if (from > to) {
      setError("The start date must come before the end date.");
      return;
    }
    setError(null);
    go(new URLSearchParams({ from, to }));
  }

  function reset() {
    setError(null);
    go(new URLSearchParams());
  }

  async function generateReport() {
    setGenerating(true);
    const pendingToast = toast.loading("Generating PDF report…");
    try {
      const response = await fetch("/api/rescuer/analytics/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: data.filters.from,
          to: data.filters.to,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) throw new Error();
      pendingToast.success("PDF report generated", {
        description: "View or download it from Generated reports above.",
      });
      startTransition(() => router.refresh());
    } catch {
      pendingToast.error("Couldn't generate this report", {
        description: "Nothing was saved. Please try again.",
      });
    } finally {
      setGenerating(false);
    }
  }

  const activity = useMemo(
    () =>
      data.activity.map((row) => ({
        label: row.label,
        fullLabel: row.fullLabel,
        values: { assigned: row.assigned, completed: row.completed },
      })),
    [data.activity],
  );

  const statusSegments = data.statusMix.map((slice) => ({
    label: slice.label,
    value: slice.value,
    color: STATUS_COLORS[slice.label] ?? "#5f7a6b",
  }));

  const outcomeSegments = [
    {
      label: "Completed",
      value: data.kpis.completed,
      color: "#165b37",
    },
    { label: "Active", value: data.kpis.active, color: "#c4791b" },
    { label: "Failed", value: data.kpis.failed, color: "#b4462f" },
    { label: "Declined", value: data.kpis.declined, color: "#5f7a6b" },
  ];

  const speciesSegments = [
    {
      label: "Dogs",
      value: data.speciesMix.find((slice) => slice.label === "Dog")?.value ?? 0,
      color: "#1f7a4d",
    },
    {
      label: "Cats",
      value: data.speciesMix.find((slice) => slice.label === "Cat")?.value ?? 0,
      color: "#7cc79a",
    },
  ];
  const speciesTotal = speciesSegments.reduce(
    (sum, segment) => sum + segment.value,
    0,
  );

  const kpis: Array<{
    label: string;
    value: number | string;
    hint: string;
    icon: typeof Siren;
    tone: StatTone;
  }> = [
    {
      label: "Assigned to you",
      value: data.kpis.assigned,
      hint: deltaHint(data.deltas.assigned),
      icon: Siren,
      tone: "clay",
    },
    {
      label: "Completed",
      value: data.kpis.completed,
      hint: deltaHint(data.deltas.completed),
      icon: CheckCircle2,
      tone: "moss",
    },
    {
      label: "Completion rate",
      value: `${data.kpis.completionRate}%`,
      hint: deltaHint(data.deltas.completionRate, "%"),
      icon: Sparkles,
      tone: "forest",
    },
    {
      label: "Active now",
      value: data.kpis.active,
      hint: "Accepted, en route, or on site",
      icon: Activity,
      tone: "amber",
    },
    {
      label: "Animals rescued",
      value: data.kpis.animalsRescued,
      hint: "Recorded on completed rescues",
      icon: PawPrint,
      tone: "moss",
    },
    {
      label: "Barangays covered",
      value: data.kpis.activeBarangays,
      hint: "Distinct areas in range",
      icon: MapPin,
      tone: "clay",
    },
  ];

  const median = data.barangayTable.length
    ? data.barangayTable.reduce((sum, row) => sum + row.avgResponseHours, 0) /
      data.barangayTable.length
    : 0;

  return (
    <div className="w-full space-y-4 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
            <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
            Field insights
          </p>
          <h1 className="mt-3 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
            Reports &amp; analytics
          </h1>
          <p className="mt-2 max-w-[64ch] text-[0.9375rem] leading-[1.7] text-ink/55">
            Your personal rescue performance — workload, completion, response
            times, and where your cases come from.
          </p>
        </div>
      </header>

      <section className="min-w-0 rounded-xl border border-ink/[0.08] bg-white p-3 shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Date range"
            className="flex flex-wrap rounded-lg border border-ink/10 bg-ink/[0.02] p-0.5"
          >
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => applyRange(option.value)}
                aria-pressed={!custom && data.filters.range === option.value}
                className={`rounded-md px-2.5 py-1 text-[0.75rem] font-medium transition-colors ${
                  !custom && data.filters.range === option.value
                    ? "bg-clay text-paper shadow-sm"
                    : "text-ink/50 hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {custom && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-clay/[0.08] px-2.5 py-1 text-[0.75rem] font-medium text-clay">
              <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.9} />
              {toDateInput(data.filters.from)} → {toDateInput(data.filters.to)}
            </span>
          )}

          <div className="ml-auto flex flex-wrap items-end gap-1.5">
            <DatePicker
              name="from"
              value={from}
              onChange={setFrom}
              placeholder="Start date"
              className="w-36"
            />
            <span className="pb-2 text-[0.75rem] text-ink/35">to</span>
            <DatePicker
              name="to"
              value={to}
              onChange={setTo}
              placeholder="End date"
              className="w-36"
            />
            <button
              type="button"
              onClick={applyCustom}
              disabled={pending}
              className="inline-flex h-9 items-center rounded-lg bg-clay px-3 text-[0.75rem] font-semibold text-paper transition-colors hover:bg-clay/90 disabled:opacity-60"
            >
              Apply
            </button>
            {custom && (
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-9 items-center rounded-lg border border-ink/12 px-2.5 text-[0.75rem] font-medium text-ink/55 transition-colors hover:border-ink/25 hover:text-ink"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        {error && (
          <p className="mt-2 text-[0.75rem] font-medium text-[#b45309]">{error}</p>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => (
          <StatCard
            key={kpi.label}
            label={kpi.label}
            value={kpi.value}
            hint={kpi.hint}
            icon={kpi.icon}
            tone={kpi.tone}
          />
        ))}
      </div>

      <section className="relative z-10 min-w-0 rounded-xl border border-ink/[0.08] bg-white p-4 shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
        <h2 className="text-[0.875rem] font-semibold text-ink">Generated reports</h2>
        <p className="mt-0.5 text-[0.75rem] text-ink/45">
          Save the current range as a narrative PDF report for your records.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="text-[0.75rem] font-medium text-ink/50">Kind</span>
            <Select
              name="rescuer-report-kind"
              value="all"
              onChange={() => undefined}
              options={[{ value: "all", label: "All data" }]}
              size="compact"
              className="mt-1 w-56"
            />
          </label>
          <div className="block">
            <span className="text-[0.75rem] font-medium text-ink/50">Format</span>
            <div className="mt-1 flex h-8 w-24 items-center rounded-lg border border-ink/15 bg-white px-2.5 text-[0.75rem] font-medium text-ink">
              PDF
            </div>
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={() => void generateReport()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-moss px-3 text-[0.75rem] font-semibold text-paper transition-colors hover:bg-moss/90 disabled:opacity-60"
          >
            <FileText className="h-3.5 w-3.5" strokeWidth={1.9} />
            {generating ? "Generating…" : "Generate report"}
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
        <div className="border-b border-ink/[0.07] px-4 py-3">
          <h3 className="text-[0.8125rem] font-semibold text-ink">Report history</h3>
          <p className="mt-0.5 text-[0.75rem] text-ink/45">Recent generated reports</p>
        </div>
        <ScrollArea className="max-h-[228px]" alwaysVisible>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[0.75rem]">
              <thead className="bg-ink/[0.015] text-[0.75rem] uppercase tracking-[0.08em] text-ink/40">
                <tr>
                  {["Kind", "Range", "Format", "Generated by", "Created", ""].map(
                    (header, index) => (
                      <th key={`${header}-${index}`} className="px-3 py-2 font-semibold">
                        {header}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/[0.05]">
                {data.generatedReports.map((report) => (
                  <tr key={report.id} className="hover:bg-ink/[0.02]">
                    <td className="px-3 py-2 font-medium text-ink/75">
                      {report.kind.replace(/_/g, " ")}
                    </td>
                    <td className="px-3 py-2 text-ink/55">
                      {report.dateFrom.slice(0, 10)} → {report.dateTo.slice(0, 10)}
                    </td>
                    <td className="px-3 py-2 uppercase text-ink/55">{report.format ?? "—"}</td>
                    <td className="px-3 py-2 text-ink/55">{report.generatedBy ?? "—"}</td>
                    <td className="px-3 py-2 text-ink/45">{report.createdAt.slice(0, 10)}</td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={`${
                            report.fileUrl ??
                            `/api/rescuer/analytics/reports/${report.id}/download`
                          }?inline=1`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-2.5 py-1 text-[0.75rem] font-semibold text-ink/70 transition-colors hover:border-ink/25 hover:text-ink"
                        >
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.9} />
                          View PDF
                        </a>
                        <a
                          href={
                            report.fileUrl ??
                            `/api/rescuer/analytics/reports/${report.id}/download`
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-moss/25 bg-moss/[0.06] px-2.5 py-1 text-[0.75rem] font-semibold text-moss transition-colors hover:bg-moss/10"
                        >
                          <Download className="h-3.5 w-3.5" strokeWidth={1.9} />
                          Download PDF
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
                {data.generatedReports.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-ink/40">
                      No reports generated yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ScrollArea>
      </section>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel
          title="Assignment activity"
          caption="Assigned vs completed in range"
          note="The green line is work dispatched to you; the amber line is rescues you closed. A widening gap means cases are piling up faster than you can finish them."
        >
          <ChartLegend
            items={[
              { label: "Assigned", color: "#1f7a4d" },
              { label: "Completed", color: "#c99a4e" },
            ]}
          />
          <AnalyticsAreaChart
            series={[
              { key: "assigned", label: "Assigned", color: "#1f7a4d" },
              { key: "completed", label: "Completed", color: "#c99a4e" },
            ]}
            data={activity}
            height={240}
            ariaLabel="Assignments and completions over time"
          />
        </Panel>

        <AnimalPopulationCard
          totalAnimals={data.kpis.assigned}
          title="Status mix"
          subtitle="Assignments by current status"
          unitLabel="assignments"
          segments={statusSegments}
        />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Panel
          title="Urgency handled"
          caption="Reports by urgency level"
          note="Shows how many of your cases were low, medium, high, or critical. Critical cases should be the smallest slice but the fastest to reach."
        >
          {data.urgencyMix.length > 0 ? (
            <AnalyticsBarChart
              data={data.urgencyMix}
              ariaLabel="Assignments by urgency"
            />
          ) : (
            <EmptyChart label="No urgent cases in range" />
          )}
        </Panel>

        <AnimalPopulationCard
          totalAnimals={speciesTotal}
          title="Species mix"
          subtitle="Dogs and cats in range"
          unitLabel="cases"
          segments={speciesSegments}
        />

        <Panel
          title="Performance"
          caption="Your response and resolution"
          note="Response time runs from the report being filed to your arrival; resolution time runs from assignment to completion. Lower is faster."
        >
          <dl className="grid gap-2 sm:grid-cols-2">
            <MetricRow
              icon={Clock}
              label="Avg response time"
              value={formatHours(data.kpis.avgResponseHours)}
              hint={deltaHint(data.deltas.avgResponseHours, "h")}
            />
            <MetricRow
              icon={CheckCircle2}
              label="Avg resolution time"
              value={formatHours(data.kpis.avgCompletionHours)}
              hint="From assignment to completion"
            />
            <MetricRow
              icon={ShieldAlert}
              label="Failed / declined"
              value={`${data.kpis.failed} / ${data.kpis.declined}`}
              hint="Cases you could not complete"
            />
            <MetricRow
              icon={MapPin}
              label="Avg response by area"
              value={formatHours(median)}
              hint={`${data.barangayTable.length} barangay${
                data.barangayTable.length === 1 ? "" : "s"
              } represented`}
            />
          </dl>
        </Panel>

        <AnimalPopulationCard
          totalAnimals={data.kpis.assigned}
          title="Case outcomes"
          subtitle="How your assignments ended"
          unitLabel="assignments"
          segments={outcomeSegments}
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel
          title="Coverage by barangay"
          caption="Where your cases come from"
          note="Compare volume and completion across areas. Lower response times in an area suggest you are already close by; high open volume may need extra coordination."
          flush
        >
          {data.barangayTable.length === 0 ? (
            <EmptyChart label="No barangay activity in range" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-left text-[0.8125rem]">
                <thead>
                  <tr className="border-b border-ink/[0.07] text-[0.6875rem] uppercase tracking-[0.08em] text-ink/40">
                    <th className="px-4 py-2 font-semibold">Barangay</th>
                    <th className="px-3 py-2 text-right font-semibold">Assigned</th>
                    <th className="px-3 py-2 text-right font-semibold">Completed</th>
                    <th className="px-3 py-2 text-right font-semibold">Rate</th>
                    <th className="px-4 py-2 text-right font-semibold">Response</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/[0.05]">
                  {data.barangayTable.map((row) => (
                    <tr key={row.barangay} className="text-ink/70">
                      <td className="px-4 py-2.5 font-medium text-ink">
                        {row.barangay}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {row.assigned}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {row.completed}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {row.completionRate}%
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatHours(row.avgResponseHours)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel
          title="Recent assignments"
          caption="Latest work in the selected range"
          note="A quick audit trail of the cases included in this report."
          flush
        >
          {data.recent.length === 0 ? (
            <EmptyChart label="No assignments in this range" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-[0.8125rem]">
                <thead>
                  <tr className="border-b border-ink/[0.07] bg-ink/[0.015] text-[0.6875rem] uppercase tracking-[0.08em] text-ink/40">
                    <th className="border-r border-ink/[0.07] px-4 py-2 font-semibold">
                      Report
                    </th>
                    <th className="border-r border-ink/[0.07] px-3 py-2 font-semibold">
                      Status
                    </th>
                    <th className="border-r border-ink/[0.07] px-3 py-2 font-semibold">
                      Animal
                    </th>
                    <th className="border-r border-ink/[0.07] px-3 py-2 font-semibold">
                      Location
                    </th>
                    <th className="px-4 py-2 font-semibold">Assigned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/[0.05]">
                  {data.recent.map((row) => (
                    <tr key={row.id} className="text-ink/70">
                      <td className="border-r border-ink/[0.06] px-4 py-2.5 font-mono text-[0.75rem] font-medium text-ink/55">
                        {row.reportCode}
                      </td>
                      <td className="border-r border-ink/[0.06] px-3 py-2.5">
                        <Badge
                          surface="light"
                          tone={STATUS_TONES[row.status] ?? "neutral"}
                        >
                          {STATUS_LABELS[row.status] ?? row.status}
                        </Badge>
                      </td>
                      <td className="border-r border-ink/[0.06] px-3 py-2.5">
                        {speciesLabel(row.species)}
                      </td>
                      <td className="border-r border-ink/[0.06] px-3 py-2.5">
                        {row.barangay ?? "Location shared"}
                      </td>
                      <td className="px-4 py-2.5 text-[0.75rem] tabular-nums text-ink/50">
                        {dateTime.format(new Date(row.assignedAt))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function Panel({
  title,
  caption,
  note,
  children,
  flush = false,
}: {
  title: string;
  caption: string;
  note: string;
  children: React.ReactNode;
  flush?: boolean;
}) {
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
      <div className="border-b border-ink/[0.07] px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <h2 className="text-[0.875rem] font-semibold text-ink">{title}</h2>
          <p className="text-[0.75rem] text-ink/40">{caption}</p>
        </div>
        <p className="mt-1 text-[0.75rem] leading-[1.55] text-ink/45">{note}</p>
      </div>
      <div className={flush ? "" : "flex-1 p-4"}>{children}</div>
    </section>
  );
}

function ChartLegend({
  items,
}: {
  items: Array<{ label: string; color: string }>;
}) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-4">
      {items.map((item) => (
        <span
          key={item.label}
          className="inline-flex items-center gap-1.5 text-[0.75rem] text-ink/55"
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

function MetricRow({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-lg border border-ink/[0.07] bg-ink/[0.015] p-3">
      <dt className="flex items-center gap-1.5 text-[0.75rem] font-medium text-ink/45">
        <Icon className="h-3.5 w-3.5 shrink-0 text-clay" strokeWidth={1.8} />
        {label}
      </dt>
      <dd className="mt-2 text-[1.125rem] font-semibold leading-none tabular-nums text-ink">
        {value}
      </dd>
      <p className="mt-1 text-[0.75rem] leading-tight text-ink/35">{hint}</p>
    </div>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="grid min-h-[140px] place-items-center rounded-lg border border-dashed border-ink/12 bg-ink/[0.015] px-4 py-6 text-center text-[0.75rem] text-ink/40">
      {label}
    </div>
  );
}
