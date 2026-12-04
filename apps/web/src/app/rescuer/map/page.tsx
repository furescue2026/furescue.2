import type { Metadata } from "next";
import { MapPin } from "lucide-react";
import { redirect } from "next/navigation";

import { RescuerExploreMap } from "@/components/rescuer/rescuer-explore-map";
import { authService, rescuesService, type Actor } from "@furescue/core";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Explore map — FuRescue rescuers",
  description: "Every submitted rescue report mapped across Mati City.",
};

export const dynamic = "force-dynamic";

export default async function RescuerMapPage() {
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

  const reports = await rescuesService.rescuerMap(actor).catch(() => []);

  return (
    <div className="w-full pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
            <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
            Field work
          </p>
          <h1 className="mt-3 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
            Explore map
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-moss/20 bg-white px-3 py-1.5 text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-moss">
          <MapPin className="h-3.5 w-3.5" strokeWidth={2} />
          {reports.length} reports
        </span>
      </header>

      <p className="mt-3 max-w-[64ch] text-[0.8125rem] leading-relaxed text-ink/50">
        See every submitted report across Mati City with its current status.
        Switch between dots and the heatmap to spot where reports are piling up.
      </p>

      <RescuerExploreMap reports={reports} />
    </div>
  );
}
