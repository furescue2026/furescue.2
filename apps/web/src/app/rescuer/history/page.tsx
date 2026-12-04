import type { Metadata } from "next";
import { History } from "lucide-react";
import { redirect } from "next/navigation";

import { RescuerAssignmentBoard } from "@/components/rescuer/rescuer-assignment-board";
import { authService, rescuesService, type Actor } from "@furescue/core";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Rescue history — FuRescue rescuers",
  description: "Completed, declined, and failed rescue assignments.",
};

export const dynamic = "force-dynamic";

export default async function RescuerHistoryPage() {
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

  const { assignments } = await rescuesService.rescuerHistory(actor);
  const completed = assignments.filter((item) => item.status === "completed").length;

  return (
    <div className="w-full pb-16">
      <header>
        <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
          <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
          Field work
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
            Rescue history
          </h1>
          <span className="rounded-full bg-moss/[0.08] px-3 py-1.5 text-[0.75rem] font-semibold tabular-nums text-moss">
            {completed} completed
          </span>
        </div>
        <p className="mt-3 max-w-[56ch] text-[0.9375rem] leading-[1.7] text-ink/55">
          Every assignment you closed out — completed rescues, declined offers,
          and cases you could not resolve.
        </p>
      </header>

      {assignments.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-ink/15 bg-white/60 p-10 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-moss/10 text-moss">
            <History className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <p className="mt-3 text-[0.9375rem] font-medium text-ink">
            No history yet
          </p>
          <p className="mx-auto mt-1 max-w-[40ch] text-[0.8125rem] leading-relaxed text-ink/50">
            Completed and declined assignments will be listed here.
          </p>
        </div>
      ) : (
        <RescuerAssignmentBoard assignments={assignments} />
      )}
    </div>
  );
}
