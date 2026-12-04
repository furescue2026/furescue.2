import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  adoptionsService,
  authService,
  type Actor,
} from "@furescue/core";

import { AdminLiveRefresh } from "@/components/admin/admin-live-refresh";
import { toAdoptionRow } from "@/components/admin/adoptions/adoptions-data";
import { AdoptionWorkbench, type TabId } from "@/components/admin/adoptions/adoptions-workbench";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Adoption applications — FuRescue admin",
  robots: { index: false, follow: false },
};

const TABS: TabId[] = [
  "all",
  "submitted",
  "under_review",
  "interview_scheduled",
  "approved",
  "completed",
  "closed",
];

interface AdoptionsPageProps {
  searchParams: Promise<{ tab?: string; view?: string; q?: string }>;
}

export default async function AdminAdoptionsPage({ searchParams }: AdoptionsPageProps) {
  const session = await readSession();
  if (!session || session.role !== "admin") redirect("/admin/login");

  const params = await searchParams;
  if (params.view === "animals") redirect("/admin/adoptions/animals");
  const initialTab = TABS.includes(params.tab as TabId) ? (params.tab as TabId) : "all";
  const initialQuery = params.q ?? "";

  const admin = await authService.me(session.sub);
  const actor: Actor = {
    userId: admin.id,
    role: admin.role,
    barangayId: admin.barangayId,
  };

  // Loaded once; filters, search, tabs, and pagination run in memory.
  const requests = await adoptionsService.listAllForAdmin(actor);

  return (
    <div className="w-full">
      <AdminLiveRefresh />

      <div className="mt-1">
        <h1 className="font-display text-[clamp(1.9rem,4.5vw,2.6rem)] leading-[1.04] tracking-[-0.03em] text-ink">
          Adoption applications
        </h1>
        <p className="mt-2 max-w-[68ch] text-[0.9375rem] leading-[1.65] text-ink/55">
          Review applications, interview adopters, approve one applicant per animal,
          and record post-adoption welfare checks.
        </p>
      </div>

      <AdoptionWorkbench
        key={`${initialTab}:${initialQuery}`}
        requests={requests.map(toAdoptionRow)}
        animals={[]}
        initialTab={initialTab}
        initialView="applications"
        initialQuery={initialQuery}
      />
    </div>
  );
}
