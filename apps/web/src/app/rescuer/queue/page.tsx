import type { Metadata } from "next";
import { Inbox } from "lucide-react";
import { redirect } from "next/navigation";

import { RescuerAssignmentBoard } from "@/components/rescuer/rescuer-assignment-board";
import { authService, rescuesService, type Actor } from "@furescue/core";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Assigned reports — FuRescue rescuers",
  description: "Rescue reports assigned to you by the dispatch team.",
};

export const dynamic = "force-dynamic";

export default async function RescuerQueuePage() {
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

  const assignments = await rescuesService.rescuerOpenAssignments(actor);

  return (
    <div className="w-full pb-16">
      <header>
        <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
          <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
          Field work
        </p>
        <h1 className="mt-3 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
          Assigned reports
        </h1>
        <p className="mt-3 max-w-[58ch] text-[0.9375rem] leading-[1.7] text-ink/55">
          Reports dispatched to you by the admin rescue team. Check the map pin
          and current status of each case before heading out.
        </p>
      </header>

      {assignments.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-ink/15 bg-white/60 p-10 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-moss/10 text-moss">
            <Inbox className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <p className="mt-3 text-[0.9375rem] font-medium text-ink">
            No assigned reports
          </p>
          <p className="mx-auto mt-1 max-w-[40ch] text-[0.8125rem] leading-relaxed text-ink/50">
            New dispatches from the admin rescue team will appear here.
          </p>
        </div>
      ) : (
        <RescuerAssignmentBoard assignments={assignments} />
      )}
    </div>
  );
}
