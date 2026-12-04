import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  adoptionsService,
  animalsService,
  authService,
  type Actor,
} from "@furescue/core";

import { AdminLiveRefresh } from "@/components/admin/admin-live-refresh";
import { toAdoptionAnimalRowFromSummary } from "@/components/admin/adoptions/adoptions-data";
import { AdoptionWorkbench } from "@/components/admin/adoptions/adoptions-workbench";
import { readSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Adoption animals — FuRescue admin",
  robots: { index: false, follow: false },
};

interface AdoptionAnimalsPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function AdminAdoptionAnimalsPage({
  searchParams,
}: AdoptionAnimalsPageProps) {
  const session = await readSession();
  if (!session || session.role !== "admin") redirect("/admin/login");

  const params = await searchParams;
  const initialQuery = params.q ?? "";

  const admin = await authService.me(session.sub);
  const actor: Actor = {
    userId: admin.id,
    role: admin.role,
    barangayId: admin.barangayId,
  };

  // Lean: only the fields the table renders, plus per-animal open counts.
  const [animals, openCounts] = await Promise.all([
    animalsService.listAdoptionCandidates(actor),
    adoptionsService.openCountsByAnimal(actor),
  ]);

  const openByAnimal = new Map(
    openCounts.map((entry) => [entry.animalId, entry.count]),
  );

  const adoptionAnimals = animals.map((animal) => ({
    ...toAdoptionAnimalRowFromSummary(animal),
    openApplications: openByAnimal.get(animal.id) ?? 0,
  }));

  return (
    <div className="w-full">
      <AdminLiveRefresh />

      <div className="mt-1">
        <h1 className="font-display text-[clamp(1.9rem,4.5vw,2.6rem)] leading-[1.04] tracking-[-0.03em] text-ink">
          Adoption animals
        </h1>
        <p className="mt-2 max-w-[68ch] text-[0.9375rem] leading-[1.65] text-ink/55">
          Animals available, pending, or already adopted. Track readiness and open
          applications, then open an animal for its full profile.
        </p>
      </div>

      <AdoptionWorkbench
        key={initialQuery}
        requests={[]}
        animals={adoptionAnimals}
        initialView="animals"
        initialQuery={initialQuery}
      />
    </div>
  );
}
