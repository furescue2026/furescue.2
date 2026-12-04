import type { Metadata } from "next";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Inbox,
  MapPin,
  MessageSquare,
  Siren,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { AnalyticsAreaChart } from "@/components/admin/charts/analytics-charts";
import { AnimalPopulationCard } from "@/components/admin/charts/animal-population-card";
import { RescuerOpenAssignments } from "@/components/rescuer/rescuer-open-assignments";
import { StatCard } from "@/components/ui/stat-card";
import { Tooltip } from "@/components/ui/tooltip";
import { authService, prisma, rescuesService, type Actor } from "@furescue/core";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Dashboard — FuRescue rescuers",
  description:
    "Your rescue workload, assignment activity, and the verified report queue.",
};

export const dynamic = "force-dynamic";

const URGENCY_TONES: Record<string, BadgeTone> = {
  low: "neutral",
  medium: "info",
  high: "warning",
  critical: "danger",
};

const OPEN_STATUSES = ["pending", "accepted", "en_route", "on_site"];
const ACTIVE_STATUSES = ["accepted", "en_route", "on_site"];

const CASE_SERIES = [
  { key: "assigned", label: "Assigned", color: "#c99a4e" },
  { key: "in_progress", label: "In progress", color: "#1f7a4d" },
  { key: "rescued", label: "Rescued", color: "#165b37" },
  { key: "unable_to_locate", label: "Unable to locate", color: "#b45309" },
  { key: "rejected", label: "Rejected", color: "#b4462f" },
  { key: "closed", label: "Closed", color: "#5f7a6b" },
];

const WORKLOAD_SEGMENTS = [
  { key: "pending", label: "Pending offers", color: "#c99a4e" },
  { key: "accepted", label: "Accepted", color: "#3b7ea1" },
  { key: "en_route", label: "En route", color: "#c4791b" },
  { key: "on_site", label: "On site", color: "#1f7a4d" },
  { key: "completed", label: "Completed", color: "#165b37" },
];

const QUEUE_STAGES: Array<{ status: string; label: string; tone: string }> = [
  { status: "critical", label: "Critical", tone: "bg-[#b4462f]" },
  { status: "high", label: "High", tone: "bg-[#c4791b]" },
  { status: "medium", label: "Medium", tone: "bg-[#3b7ea1]" },
  { status: "low", label: "Low", tone: "bg-ink/35" },
];

const dateTime = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
});

const longDate = new Intl.DateTimeFormat("en-PH", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "Asia/Manila",
});

const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" });
const shortDay = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  timeZone: "Asia/Manila",
});
const fullDay = new Intl.DateTimeFormat("en-PH", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "Asia/Manila",
});

function humanize(value: string) {
  return value
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function Breakdown({
  stages,
  counts,
  unit,
}: {
  stages: Array<{ status: string; label: string; tone: string }>;
  counts: Record<string, number>;
  unit: { one: string; many: string };
}) {
  const max = Math.max(1, ...stages.map((stage) => counts[stage.status] ?? 0));

  return (
    <ul className="space-y-2.5">
      {stages.map((stage) => {
        const value = counts[stage.status] ?? 0;
        return (
          <li key={stage.status}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[0.75rem] text-ink/60">{stage.label}</span>
              <span className="font-mono text-[0.75rem] tabular-nums text-ink/45">
                {value}
              </span>
            </div>
            <Tooltip
              content={
                <>
                  <span className="block text-[0.75rem] font-medium uppercase tracking-[0.08em] text-paper/50">
                    {stage.label}
                  </span>
                  <span className="block text-[0.8125rem] font-semibold text-paper">
                    {value} {value === 1 ? unit.one : unit.many}
                  </span>
                </>
              }
            >
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/[0.06]">
                <div
                  className={`h-full rounded-full ${stage.tone} transition-[width]`}
                  style={{
                    width: `${value === 0 ? 0 : Math.max(6, (value / max) * 100)}%`,
                  }}
                />
              </div>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

export default async function RescuerDashboardPage() {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");
  if (session.role !== "rescuer") redirect("/feed");

  const user = await authService.me(session.sub);
  const actor: Actor = {
    userId: user.id,
    role: user.role,
    barangayId: user.barangayId,
  };

  const [home, queue] = await Promise.all([
    rescuesService.rescuerHome(actor),
    rescuesService.rescuerQueue(actor),
  ]);

  const today = dayKey.format(new Date());
  const assignments = [...home.assignments].sort((a, b) => {
    const rank = (status: string) => {
      if (status === "pending") return 0;
      if (ACTIVE_STATUSES.includes(status)) return 1;
      return 2;
    };
    const difference = rank(a.status) - rank(b.status);
    return difference !== 0 ? difference : b.assignedAt.localeCompare(a.assignedAt);
  });

  const openAssignments = assignments.filter((item) =>
    OPEN_STATUSES.includes(item.status),
  );
  const activeAssignments = assignments.filter((item) =>
    ACTIVE_STATUSES.includes(item.status),
  );
  const pendingOffers = assignments.filter((item) => item.status === "pending");
  const completedToday = assignments.filter(
    (item) =>
      item.status === "completed" &&
      item.completedAt != null &&
      dayKey.format(new Date(item.completedAt)) === today,
  );

  const workloadCounts = assignments.reduce<Record<string, number>>(
    (counts, assignment) => {
      counts[assignment.status] = (counts[assignment.status] ?? 0) + 1;
      return counts;
    },
    {},
  );

  const urgencyCounts = queue.reports.reduce<Record<string, number>>(
    (counts, report) => {
      counts[report.urgency] = (counts[report.urgency] ?? 0) + 1;
      return counts;
    },
    {},
  );

  const rangeStart = new Date();
  rangeStart.setDate(rangeStart.getDate() - 29);
  rangeStart.setHours(0, 0, 0, 0);

  const reportIds = Array.from(
    new Set(assignments.map((assignment) => assignment.reportId)),
  );
  const statusHistory =
    reportIds.length > 0
      ? await prisma.reportStatusHistory.findMany({
          where: {
            reportId: { in: reportIds },
            changedAt: { gte: rangeStart },
          },
          select: { newStatus: true, changedAt: true },
        })
      : [];

  const caseKeys = new Set(CASE_SERIES.map((series) => series.key));
  const trendDays = Array.from({ length: 30 }, (_, index) => {
    const day = new Date();
    day.setDate(day.getDate() - (29 - index));
    return day;
  });

  const historyByDay = new Map<string, Record<string, number>>();
  for (const entry of statusHistory) {
    if (!caseKeys.has(entry.newStatus)) continue;
    const key = dayKey.format(entry.changedAt);
    const row = historyByDay.get(key) ?? {};
    row[entry.newStatus] = (row[entry.newStatus] ?? 0) + 1;
    historyByDay.set(key, row);
  }

  const activityTrend = trendDays.map((day) => ({
    label: shortDay.format(day),
    fullLabel: fullDay.format(day),
    values: historyByDay.get(dayKey.format(day)) ?? {},
  }));

  const rangeTotals = Object.fromEntries(
    CASE_SERIES.map((series) => [
      series.key,
      activityTrend.reduce(
        (total, row) => total + (row.values[series.key] ?? 0),
        0,
      ),
    ]),
  ) as Record<string, number>;

  const queuePreview = queue.reports.slice(0, 5);
  const openPreview = openAssignments.slice(0, 5);

  const quickActions = [
    {
      href: "/rescuer/queue",
      label: "Verified queue",
      copy: `${queue.reports.length} waiting`,
      icon: Siren,
    },
    {
      href: "/rescuer/history",
      label: "Rescue history",
      copy: "Past assignments",
      icon: ClipboardList,
    },
    {
      href: "/rescuer/messages",
      label: "Chat",
      copy: `${home.unreadMessages} unread`,
      icon: MessageSquare,
    },
    {
      href: "/rescuer/profile",
      label: "Profile",
      copy: "Account details",
      icon: UserRound,
    },
  ];

  return (
    <div className="w-full pb-16">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="font-display text-[clamp(1.9rem,4.5vw,2.6rem)] leading-[1.04] tracking-[-0.03em] text-ink">
            Welcome back,{" "}
            <span className="font-display-italic text-clay">
              {user.firstName.toLowerCase()}.
            </span>
          </h1>
          <p className="mt-2 max-w-[56ch] text-[0.9375rem] leading-[1.65] text-ink/55">
            Here is your rescue workload and the reports waiting for a rescuer
            today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-ink/10 bg-white px-3 text-[0.75rem] font-medium text-ink/60">
            <CalendarDays className="h-3.5 w-3.5 text-ink/35" strokeWidth={1.8} />
            {longDate.format(new Date())}
          </span>
          <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-moss/20 bg-moss/[0.06] px-3 text-[0.75rem] font-medium text-moss">
            <span className="h-1.5 w-1.5 rounded-full bg-moss" />
            Field operational
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open assignments"
          value={openAssignments.length}
          hint={`${activeAssignments.length} active in the field`}
          icon={ClipboardList}
          tone="clay"
        />
        <StatCard
          label="Pending offers"
          value={pendingOffers.length}
          hint="Waiting for your reply"
          icon={Siren}
          tone="amber"
        />
        <StatCard
          label="Completed today"
          value={completedToday.length}
          hint="Closed out today"
          icon={CheckCircle2}
          tone="moss"
          href="/rescuer/history"
        />
        <StatCard
          label="Verified queue"
          value={queue.reports.length}
          hint="Reports awaiting dispatch"
          icon={Inbox}
          tone="forest"
          href="/rescuer/queue"
        />
      </div>

      <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/[0.07] px-4 py-3.5">
            <div>
              <h2 className="text-[0.9375rem] font-semibold text-ink">
                Assignment activity
              </h2>
              <p className="mt-0.5 text-[0.75rem] text-ink/45">
                Case status changes over the last 30 days.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-ink/[0.05] px-2.5 py-1 text-[0.75rem] font-semibold text-ink/55">
              30 days
            </span>
          </div>

          <div className="min-w-0 overflow-hidden px-4 pt-4">
            <AnalyticsAreaChart
              ariaLabel="Case status changes per day over the last 30 days"
              series={CASE_SERIES}
              data={activityTrend}
              height={220}
            />
          </div>

          <ul className="mx-4 mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-ink/[0.06] pt-3 text-[0.75rem] sm:grid-cols-3">
            {CASE_SERIES.map((series) => (
              <li key={series.key} className="flex items-center gap-2">
                <span
                  className="h-1.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: series.color }}
                />
                <span className="truncate text-ink/55">{series.label}</span>
                <span className="ml-auto font-mono tabular-nums text-ink/45">
                  {rangeTotals[series.key] ?? 0}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/[0.07] px-4 py-2.5 text-[0.75rem] text-ink/45">
            <span>
              <span className="font-semibold text-ink/70">
                {assignments.length}
              </span>{" "}
              total cases
            </span>
            <span>
              <span className="font-semibold text-ink/70">
                {rangeTotals.rescued ?? 0}
              </span>{" "}
              rescued ·{" "}
              <span className="font-semibold text-ink/70">
                {rangeTotals.closed ?? 0}
              </span>{" "}
              closed in range
            </span>
          </div>
        </section>

        <AnimalPopulationCard
          totalAnimals={assignments.length}
          title="Your workload"
          subtitle="Assignments by current status"
          unitLabel="assignments"
          segments={WORKLOAD_SEGMENTS.map((segment) => ({
            label: segment.label,
            color: segment.color,
            value: workloadCounts[segment.key] ?? 0,
          }))}
        />
      </div>

      <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
          <div className="flex items-center justify-between gap-3 border-b border-ink/[0.07] px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <h2 className="truncate text-[0.9375rem] font-semibold text-ink">
                Verified queue
              </h2>
              <span className="shrink-0 rounded-full bg-clay/10 px-2 py-0.5 text-[0.75rem] font-semibold text-clay">
                {queue.reports.length} waiting
              </span>
            </div>
            <Link
              href="/rescuer/queue"
              className="inline-flex shrink-0 items-center gap-1 text-[0.75rem] font-medium text-ink/50 transition-colors hover:text-clay"
            >
              View all
              <ArrowUpRight className="h-3 w-3" strokeWidth={2} />
            </Link>
          </div>

          {queuePreview.length === 0 ? (
            <p className="px-4 py-8 text-center text-[0.8125rem] text-ink/45">
              The verified queue is clear right now.
            </p>
          ) : (
            <ul className="divide-y divide-ink/[0.06] px-4">
              {queuePreview.map((report) => (
                <li
                  key={report.id}
                  className="flex flex-wrap items-start justify-between gap-2 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        surface="light"
                        tone={URGENCY_TONES[report.urgency] ?? "neutral"}
                      >
                        {humanize(report.urgency)}
                      </Badge>
                      <span className="text-[0.75rem] font-medium text-ink/45">
                        {report.reportCode}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-1 text-[0.875rem] leading-snug text-ink">
                      {report.description}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-[0.75rem] text-ink/45">
                      <MapPin className="h-3 w-3 text-clay" strokeWidth={2} />
                      {report.landmark ?? report.barangay ?? "Location shared"}
                    </p>
                  </div>
                  <span className="text-[0.75rem] text-ink/40">
                    {dateTime.format(new Date(report.submittedAt))}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="border-t border-ink/[0.07] px-4 py-2.5 text-[0.75rem] leading-[1.5] text-ink/40">
            Verified reports are dispatched by the admin rescue team.
          </p>
        </section>

        <section className="flex h-full min-w-0 flex-col rounded-xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
          <div className="flex h-[52px] items-center border-b border-ink/[0.07] px-4">
            <h2 className="text-[0.9375rem] font-semibold text-ink">
              Quick actions
            </h2>
          </div>
          <div className="flex-1 p-3">
            <ul className="grid h-full min-w-0 auto-rows-fr grid-cols-1 gap-2 min-[360px]:grid-cols-2 lg:grid-cols-1">
              {quickActions.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href} className="min-w-0">
                    <Link
                      href={item.href}
                      className="group flex h-full min-w-0 items-center gap-2.5 rounded-lg border border-ink/[0.06] bg-ink/[0.015] px-2.5 py-2.5 transition-colors hover:border-clay/30 hover:bg-clay/[0.04]"
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-white text-ink/50 shadow-[0_1px_2px_rgba(20,30,25,0.06)] transition-colors group-hover:text-clay">
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.75rem] font-medium leading-tight text-ink">
                          {item.label}
                        </span>
                        <span className="block text-[0.6875rem] leading-tight text-ink/40">
                          {item.copy}
                        </span>
                      </span>
                      <ArrowUpRight
                        className="h-3 w-3 shrink-0 text-ink/20 transition-colors group-hover:text-clay"
                        strokeWidth={2}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>

      <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
          <div className="flex items-center justify-between gap-3 border-b border-ink/[0.07] px-4 py-3.5">
            <h2 className="text-[0.9375rem] font-semibold text-ink">
              Your open assignments
            </h2>
            <span className="text-[0.75rem] text-ink/40">
              {openAssignments.length} open
            </span>
          </div>

          {openPreview.length === 0 ? (
            <p className="px-4 py-8 text-center text-[0.8125rem] text-ink/45">
              No open assignments. New dispatches will appear here.
            </p>
          ) : (
            <RescuerOpenAssignments assignments={openPreview} />
          )}
        </section>

        <section className="min-w-0 rounded-xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
          <div className="flex items-center justify-between border-b border-ink/[0.07] px-4 py-3.5">
            <div>
              <h2 className="text-[0.9375rem] font-semibold text-ink">
                Queue by urgency
              </h2>
              <p className="mt-0.5 text-[0.75rem] text-ink/45">
                How urgent the reports awaiting dispatch are.
              </p>
            </div>
            <Siren className="h-4 w-4 text-clay" strokeWidth={1.8} />
          </div>
          <div className="px-4 py-4">
            {queue.reports.length === 0 ? (
              <p className="py-4 text-center text-[0.8125rem] text-ink/45">
                No verified reports waiting.
              </p>
            ) : (
              <Breakdown
                stages={QUEUE_STAGES}
                counts={urgencyCounts}
                unit={{ one: "report", many: "reports" }}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
