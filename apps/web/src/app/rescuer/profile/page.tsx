import type { Metadata } from "next";
import { ArrowUpRight, PawPrint, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { RescuerProfilePanel } from "@/components/rescuer/rescuer-profile-panel";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { authService, prisma, rescuesService, type Actor } from "@furescue/core";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Your account — FuRescue rescuers",
  description: "Your rescuer profile, field record, and account details.",
};

export const dynamic = "force-dynamic";

const ASSIGNMENT_TONES: Record<string, BadgeTone> = {
  pending: "pending",
  accepted: "info",
  en_route: "progress",
  on_site: "progress",
  completed: "success",
  declined: "danger",
  failed: "warning",
};

const OPEN_STATUSES = ["pending", "accepted", "en_route", "on_site"];
const ACTIVE_STATUSES = ["accepted", "en_route", "on_site"];

function statusLabel(status: string) {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(new Date(date));
}

function memberSince(date: Date) {
  return new Intl.DateTimeFormat("en-PH", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export default async function RescuerProfilePage() {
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

  const [home, barangay] = await Promise.all([
    rescuesService.rescuerHome(actor).catch(() => null),
    user.barangayId != null
      ? prisma.barangay.findUnique({
          where: { id: user.barangayId },
          select: { name: true },
        })
      : Promise.resolve(null),
  ]);

  const assignments = home?.assignments ?? [];
  const open = assignments.filter((item) => OPEN_STATUSES.includes(item.status)).length;
  const active = assignments.filter((item) => ACTIVE_STATUSES.includes(item.status)).length;
  const completed = assignments.filter((item) => item.status === "completed").length;

  return (
    <div className="w-full pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
            <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
            Profile
          </p>
          <h1 className="mt-3 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
            Your account
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-moss/20 bg-white px-3 py-1.5 text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-moss">
          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
          Rescuer
        </span>
      </header>

      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:items-start">
        <RescuerProfilePanel
          profile={{
            firstName: user.firstName,
            middleName: user.middleName,
            lastName: user.lastName,
            phoneNumber: user.phoneNumber,
            profilePhotoUrl: user.profilePhotoUrl,
          }}
          email={user.email}
          barangayName={barangay?.name ?? null}
          memberSince={memberSince(user.createdAt)}
          stats={{ open, active, completed }}
        />

        <div className="min-w-0 space-y-6">
          <section id="assignments" className="scroll-mt-28">
            <div className="mb-2.5 flex items-baseline justify-between">
              <h2 className="font-display text-[1.2rem] leading-none tracking-[-0.02em] text-ink">
                My assignments
              </h2>
              <span className="text-[0.75rem] text-ink/40">
                {assignments.length} total
              </span>
            </div>
            {assignments.length === 0 ? (
              <EmptyCard
                title="No assignments yet"
                copy="Rescue assignments dispatched to you appear here with their status and field updates."
              />
            ) : (
              <ul className="divide-y divide-ink/[0.06] overflow-hidden rounded-2xl border border-ink/[0.07] bg-white px-4">
                {assignments.map((assignment) => (
                  <li
                    key={assignment.id}
                    className="flex flex-col gap-1.5 py-3.5 transition-colors hover:bg-ink/[0.015] sm:flex-row sm:items-start sm:justify-between sm:gap-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-ink/[0.06] text-ink/30">
                        {assignment.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={assignment.photoUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <PawPrint className="h-4 w-4" strokeWidth={1.7} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[0.875rem] font-medium text-ink">
                          {statusLabel(assignment.reportType)} ·{" "}
                          {assignment.species === "unknown"
                            ? "Animal"
                            : assignment.species === "dog"
                              ? "Dog"
                              : "Cat"}
                        </p>
                        <p className="mt-0.5 truncate text-[0.75rem] text-ink/50">
                          {assignment.reportCode} ·{" "}
                          {assignment.barangay ?? "Mati City"} ·{" "}
                          {formatDate(assignment.assignedAt)}
                        </p>
                      </div>
                    </div>
                    <Badge
                      tone={ASSIGNMENT_TONES[assignment.status] ?? "neutral"}
                      surface="light"
                      className="shrink-0 self-start"
                    >
                      {statusLabel(assignment.status)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Link
            href="/rescuer/queue"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-moss/15 bg-gradient-to-br from-[#E7F4EB] to-[#D6EBDD] px-5 py-4 transition-colors hover:border-moss/30"
          >
            <div>
              <p className="text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-moss">
                Field reminder
              </p>
              <p className="mt-1 font-display text-base leading-tight tracking-[-0.02em] text-ink sm:text-lg">
                Keep every assignment status current
              </p>
            </div>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/70 text-moss transition-transform group-hover:-translate-y-0.5">
              <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function EmptyCard({
  title,
  copy,
  action,
}: {
  title: string;
  copy: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="rounded-2xl border border-dashed border-ink/15 bg-white/60 px-5 py-9 text-center">
      <p className="text-[0.875rem] font-medium text-ink/70">{title}</p>
      <p className="mx-auto mt-1.5 max-w-[42ch] text-[0.75rem] leading-relaxed text-ink/45">
        {copy}
      </p>
      {action && (
        <Link
          href={action.href}
          className="mt-3 inline-flex text-[0.75rem] font-medium text-clay transition-colors hover:text-moss"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
