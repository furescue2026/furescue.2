import type { Metadata } from "next";

import { MyReports } from "@/components/reports/my-reports";

export const metadata: Metadata = {
  title: "My reports — FuRescue",
  description:
    "Follow every animal report you submitted, from verification to rescue.",
};

export const dynamic = "force-dynamic";

export default async function MyReportsPage() {
  return (
    <div className="lg:pl-[268px]">
      <div className="w-full px-4 pb-24 pt-5 sm:px-6 lg:pr-10 lg:pt-8">
        <main className="w-full">
          <header>
            <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
              <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
              Report history
            </p>
            <h1 className="mt-3 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
              My reports
            </h1>
            <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-[1.7] text-ink/55">
              Follow every case you submitted, from verification to rescue.
            </p>
          </header>

          <MyReports />
        </main>
      </div>
    </div>
  );
}
