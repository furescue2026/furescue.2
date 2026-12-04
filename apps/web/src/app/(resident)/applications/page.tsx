import type { Metadata } from "next";

import { MyApplications } from "@/components/adoptions/my-applications";

export const metadata: Metadata = {
  title: "My applications — FuRescue",
  description:
    "Follow your adoption applications from review to interview and approval.",
};

export const dynamic = "force-dynamic";

export default async function MyApplicationsPage() {
  return (
    <div className="lg:pl-[268px]">
      <div className="w-full px-4 pb-24 pt-5 sm:px-6 lg:pr-10 lg:pt-8">
        <main className="w-full">
          <header>
            <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
              <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
              Adoption journey
            </p>
            <h1 className="mt-3 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
              My applications
            </h1>
            <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-[1.7] text-ink/55">
              Follow each adoption from review to interview and approval.
            </p>
          </header>

          <MyApplications />
        </main>
      </div>
    </div>
  );
}
