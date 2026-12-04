import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RescuerAnalyticsConsole } from "@/components/rescuer/rescuer-analytics-console";
import {
  authService,
  rescuesService,
  type Actor,
  type RescuerAnalyticsRange,
} from "@furescue/core";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Reports & analytics — FuRescue rescuers",
  description:
    "Your personal rescue performance, response times, and case coverage.",
};

export const dynamic = "force-dynamic";

const RANGES: RescuerAnalyticsRange[] = ["7d", "30d", "90d", "12m", "all"];

function parseRange(value: string | undefined): RescuerAnalyticsRange {
  return RANGES.includes(value as RescuerAnalyticsRange)
    ? (value as RescuerAnalyticsRange)
    : "30d";
}

function parseDate(value: string | undefined): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

export default async function RescuerAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");
  if (session.role !== "rescuer") redirect("/feed");

  const params = await searchParams;
  const user = await authService.me(session.sub);
  const actor: Actor = {
    userId: user.id,
    role: user.role,
    barangayId: user.barangayId,
  };

  const data = await rescuesService.rescuerAnalytics(actor, {
    range: parseRange(params.range),
    from: parseDate(params.from),
    to: parseDate(params.to),
  });

  return <RescuerAnalyticsConsole data={data} />;
}
