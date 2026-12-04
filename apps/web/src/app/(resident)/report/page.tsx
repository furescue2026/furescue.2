import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ChatDockProvider } from "@/components/messages/chat-dock";
import { ReportForm } from "@/components/reports/report-form";
import { readSession } from "@/lib/auth/session";
import { getResidentOverview } from "@/lib/resident/overview";

export const metadata: Metadata = {
  title: "Report an animal — FuRescue",
  description:
    "Report a stray, injured, or abandoned animal in Mati City so the FuRescue team can respond.",
};

export default async function ReportPage() {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");

  const overview = await getResidentOverview(session.sub).catch(() => null);
  if (!overview) redirect("/login");

  const { user, barangayName } = overview;

  return (
    <ChatDockProvider currentUserId={user.id}>
      <div className="lg:pl-[268px]">
        <div className="w-full px-4 pb-24 pt-5 sm:px-6 lg:pr-10 lg:pt-8">
          <main className="w-full">
            <header className="max-w-[62ch]">
              <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
                <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
                Report an animal
              </p>
              <h1 className="mt-3 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
                Help an animal in need.
              </h1>
              <p className="mt-4 text-[0.9375rem] leading-[1.7] text-ink/55">
                Tell us what you saw in {barangayName ?? "Mati City"}. Pin the
                location, describe the situation, and the City Vet team will
                verify it before dispatching a rescuer.
              </p>
            </header>

            <ReportForm defaultBarangayId={user.barangayId ?? undefined} />
          </main>
        </div>
      </div>
    </ChatDockProvider>
  );
}
