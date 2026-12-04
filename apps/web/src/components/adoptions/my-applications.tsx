"use client";

import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Clock3,
  Heart,
  Home,
  PawPrint,
  Plus,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface AnimalSummary {
  id: string;
  animalCode: string;
  name: string | null;
  species: string;
  primaryPhotoUrl: string | null;
  lifecycleStatus: string;
  media: Array<{ fileUrl: string }>;
}

interface MyApplication {
  id: string;
  requestCode: string;
  status: string;
  housingType: string | null;
  isOwnedProperty: boolean | null;
  hasFencedArea: boolean | null;
  householdMembers: number | null;
  hasOtherPets: boolean | null;
  otherPetsDetails: string | null;
  priorPetExperience: string | null;
  reasonForAdopting: string | null;
  validIdUrl: string | null;
  homePhotoUrl: string | null;
  decisionRemarks: string | null;
  interviewSchedule: string | null;
  releaseDate: string | null;
  createdAt: string;
  animal: AnimalSummary;
  reviewer: { id: string; firstName: string; lastName: string } | null;
}

const STATUS_TONES: Record<string, BadgeTone> = {
  submitted: "pending",
  under_review: "info",
  interview_scheduled: "progress",
  approved: "success",
  completed: "success",
  rejected: "danger",
  withdrawn: "neutral",
};

const STATUS_BARS: Record<string, string> = {
  submitted: "bg-[#c4791b]",
  under_review: "bg-[#3b7ea1]",
  interview_scheduled: "bg-clay",
  approved: "bg-moss",
  completed: "bg-moss",
  rejected: "bg-[#b4462f]",
  withdrawn: "bg-ink/30",
};

const FILTERS: Array<{ value: string; label: string }> = [
  { value: "all", label: "All" },
  { value: "review", label: "In review" },
  { value: "interview", label: "Interview" },
  { value: "approved", label: "Approved" },
  { value: "closed", label: "Closed" },
];

function statusLabel(status: string) {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function housingLabel(value: string | null) {
  if (!value) return "Not specified";
  return statusLabel(value);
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

function matchesFilter(application: MyApplication, filter: string) {
  if (filter === "all") return true;
  if (filter === "review") {
    return ["submitted", "under_review"].includes(application.status);
  }
  if (filter === "interview") return application.status === "interview_scheduled";
  if (filter === "approved") {
    return ["approved", "completed"].includes(application.status);
  }
  return ["rejected", "withdrawn"].includes(application.status);
}

export function MyApplications() {
  const [applications, setApplications] = useState<MyApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let active = true;

    fetch("/api/adoptions/mine?pageSize=100")
      .then((response) => response.json())
      .then((json) => {
        if (!active) return;
        if (!json?.ok) {
          throw new Error(
            json?.error?.message ?? "Could not load your applications",
          );
        }
        setApplications(json.data.items as MyApplication[]);
      })
      .catch((cause) => {
        if (!active) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not load your applications",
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
      all: applications.length,
      review: applications.filter((item) => matchesFilter(item, "review"))
        .length,
      interview: applications.filter((item) => matchesFilter(item, "interview"))
        .length,
      approved: applications.filter((item) => matchesFilter(item, "approved"))
        .length,
      closed: applications.filter((item) => matchesFilter(item, "closed"))
        .length,
    }),
    [applications],
  );

  const visible = applications.filter((item) => matchesFilter(item, filter));

  if (loading) {
    return (
      <div className="mt-6 space-y-5" aria-busy="true" aria-live="polite">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2E1C] via-[#124a2c] to-[#165B37] p-5 sm:p-6">
          <div className="h-2.5 w-32 animate-pulse rounded bg-white/15" />
          <div className="mt-3 h-9 w-44 animate-pulse rounded bg-white/20" />
          <div className="mt-2 h-3 w-[min(46ch,80%)] animate-pulse rounded bg-white/10" />
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="h-[68px] animate-pulse rounded-2xl bg-white/[0.07] ring-1 ring-inset ring-white/10"
              />
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 5 }, (_, index) => (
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
        <span className="sr-only">Loading your applications</span>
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

  if (applications.length === 0) {
    return (
      <div className="mt-6">
        <ApplicationsBanner counts={counts} />
        <div className="mt-5 rounded-3xl border border-dashed border-ink/15 bg-white/60 px-6 py-14 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-clay/[0.1] text-clay">
            <Heart className="h-6 w-6" strokeWidth={1.8} />
          </span>
          <p className="mt-4 font-display text-xl tracking-[-0.02em] text-ink">
            No applications yet
          </p>
          <p className="mx-auto mt-1.5 max-w-[42ch] text-[0.8125rem] leading-relaxed text-ink/50">
            When you apply to adopt a rescue, its review progress and interview
            schedule will appear here.
          </p>
          <Link href="/adopt" className="mt-4 inline-flex">
            <Button size="md">
              <PawPrint className="h-3.5 w-3.5" strokeWidth={2.2} />
              Meet the animals
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <ApplicationsBanner counts={counts} />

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
          No applications in this view.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visible.map((application) => (
            <ApplicationCard key={application.id} application={application} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ApplicationsBanner({
  counts,
}: {
  counts: {
    all: number;
    review: number;
    interview: number;
    approved: number;
    closed: number;
  };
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
            Adoption journey
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-[2.75rem] leading-none tracking-[-0.04em]">
              {counts.all}
            </span>
            <span className="text-[0.8125rem] text-paper/55">
              {counts.all === 1 ? "application filed" : "applications filed"}
            </span>
          </div>
          <p className="mt-1.5 max-w-[46ch] text-[0.8125rem] leading-relaxed text-paper/60">
            Follow each adoption from review to interview and approval.
          </p>
        </div>

        <Link
          href="/adopt"
          className="group inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-4 text-[0.75rem] font-semibold text-paper ring-1 ring-inset ring-white/15 transition-colors hover:bg-white/15"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
          Meet the animals
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      </div>

      <div className="relative mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <BannerStat
          label="In review"
          value={counts.review}
          icon={<Clock3 className="h-3.5 w-3.5" strokeWidth={2} />}
        />
        <BannerStat
          label="Interview"
          value={counts.interview}
          icon={<CalendarDays className="h-3.5 w-3.5" strokeWidth={2} />}
        />
        <BannerStat
          label="Approved"
          value={counts.approved}
          icon={<ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />}
        />
        <BannerStat
          label="Closed"
          value={counts.closed}
          icon={<Heart className="h-3.5 w-3.5" strokeWidth={2} />}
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

function ApplicationCard({ application }: { application: MyApplication }) {
  const [open, setOpen] = useState(false);
  const animal = application.animal;
  const photo = animal.primaryPhotoUrl ?? animal.media[0]?.fileUrl ?? null;

  return (
    <li className="group relative overflow-hidden rounded-2xl border border-ink/[0.07] bg-white shadow-[0_1px_2px_rgba(16,36,26,0.04)] transition-all hover:border-ink/12 hover:shadow-[0_18px_36px_-28px_rgba(16,36,26,0.4)]">
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1 ${
          STATUS_BARS[application.status] ?? "bg-ink/20"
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
              {animal.name ?? animal.animalCode}
            </p>
            <span className="text-[0.75rem] text-ink/40">
              {animal.species === "unknown"
                ? "Animal"
                : animal.species.charAt(0).toUpperCase() + animal.species.slice(1)}
            </span>
          </div>

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.75rem] text-ink/50">
            <span className="rounded-md bg-ink/[0.04] px-1.5 py-0.5 font-mono text-[0.75rem] tracking-wide text-ink/60">
              {application.requestCode}
            </span>
            <span className="inline-flex items-center gap-1">
              <Home className="h-3 w-3" strokeWidth={1.9} />
              {housingLabel(application.housingType)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3 w-3" strokeWidth={1.9} />
              {formatDate(application.createdAt)}
            </span>
          </p>

          {application.interviewSchedule && (
            <p className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-clay/[0.08] px-2 py-1 text-[0.75rem] font-medium text-clay">
              <CalendarDays className="h-3 w-3" strokeWidth={2} />
              Interview {formatDateTime(application.interviewSchedule)}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2.5 self-center">
          <Badge
            tone={STATUS_TONES[application.status] ?? "neutral"}
            surface="light"
          >
            {statusLabel(application.status)}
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
          {application.reasonForAdopting && (
            <p className="text-[0.8125rem] leading-relaxed text-ink/65">
              {application.reasonForAdopting}
            </p>
          )}

          <dl className="mt-4 grid gap-2 rounded-xl border border-ink/[0.06] bg-white px-3.5 py-3 sm:grid-cols-2">
            <Detail label="Housing" value={housingLabel(application.housingType)} />
            <Detail
              label="Property"
              value={
                application.isOwnedProperty == null
                  ? "Not specified"
                  : application.isOwnedProperty
                    ? "Owned"
                    : "Rented"
              }
            />
            <Detail
              label="Fenced area"
              value={
                application.hasFencedArea == null
                  ? "Not specified"
                  : application.hasFencedArea
                    ? "Yes"
                    : "No"
              }
            />
            <Detail
              label="Household"
              value={
                application.householdMembers == null
                  ? "Not specified"
                  : `${application.householdMembers} ${
                      application.householdMembers === 1 ? "person" : "people"
                    }`
              }
            />
            <Detail
              label="Other pets"
              value={
                application.hasOtherPets == null
                  ? "Not specified"
                  : application.hasOtherPets
                    ? application.otherPetsDetails ?? "Yes"
                    : "None"
              }
            />
            <Detail
              label="Experience"
              value={application.priorPetExperience ?? "Not specified"}
            />
            {application.reviewer && (
              <Detail
                label="Reviewed by"
                value={`${application.reviewer.firstName} ${application.reviewer.lastName}`}
              />
            )}
            {application.releaseDate && (
              <Detail
                label="Release date"
                value={formatDate(application.releaseDate)}
              />
            )}
          </dl>

          {(application.validIdUrl || application.homePhotoUrl) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {application.validIdUrl && (
                <a
                  href={application.validIdUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-ink/10 bg-white px-3 py-1.5 text-[0.75rem] font-medium text-ink/60 transition-colors hover:border-ink/25 hover:text-ink"
                >
                  <UserRound className="h-3 w-3" strokeWidth={2} />
                  Valid ID
                </a>
              )}
              {application.homePhotoUrl && (
                <a
                  href={application.homePhotoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-ink/10 bg-white px-3 py-1.5 text-[0.75rem] font-medium text-ink/60 transition-colors hover:border-ink/25 hover:text-ink"
                >
                  <Home className="h-3 w-3" strokeWidth={2} />
                  Home photo
                </a>
              )}
            </div>
          )}

          {application.decisionRemarks && (
            <div className="mt-4 rounded-xl bg-moss/[0.06] px-3.5 py-3">
              <p className="text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-moss">
                Review notes
              </p>
              <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink/65">
                {application.decisionRemarks}
              </p>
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
