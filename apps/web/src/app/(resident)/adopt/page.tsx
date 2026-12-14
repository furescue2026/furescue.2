import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { adoptionsService, healthService } from "@furescue/core";

import {
  AdoptAnimals,
  type AdoptableAnimalRow,
} from "@/components/adoptions/adopt-animals";
import { ChatDockProvider } from "@/components/messages/chat-dock";
import { ToastProvider } from "@/components/ui/toast";
import { readSession } from "@/lib/auth/session";
import { getResidentOverview } from "@/lib/resident/overview";

export const metadata: Metadata = {
  title: "Adopt an animal — FuRescue",
  description:
    "Browse animals listed for adoption by the FuRescue team and send an application.",
};

export default async function AdoptPage() {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");

  const overview = await getResidentOverview(session.sub).catch(() => null);
  if (!overview) redirect("/login");

  const { user } = overview;

  const available = await adoptionsService
    .listAvailable(overview.actor)
    .catch(() => []);

  const healthByAnimal = new Map(
    await Promise.all(
      available.map(async (animal) => {
        const health = await healthService
          .getAnimalHealth(animal.id)
          .catch(() => null);
        return [animal.id, health] as const;
      }),
    ),
  );

  const animals: AdoptableAnimalRow[] = available.map((animal) => {
    const health = healthByAnimal.get(animal.id);

    return {
      id: animal.id,
      animalCode: animal.animalCode,
      name: animal.name,
      species: animal.species,
      breedType: animal.breedType,
      sex: animal.sex,
      estimatedAgeMonths: animal.estimatedAgeMonths,
      size: animal.size,
      colorMarkings: animal.colorMarkings,
      temperament: animal.temperament,
      description: animal.description,
      primaryPhotoUrl: animal.primaryPhotoUrl,
      model3dUrl: animal.model3dUrl ?? null,
      weightKg: animal.weightKg === null ? null : Number(animal.weightKg),
      isNeutered: animal.isNeutered,
      microchipNo: animal.microchipNo,
      originType: animal.originType,
      intakeDate: animal.intakeDate?.toISOString() ?? null,
      createdAt: animal.createdAt.toISOString(),
      lifecycleStatus: animal.lifecycleStatus,
      media: animal.media.map((item) => ({ fileUrl: item.fileUrl })),
      health: health
        ? {
            records: health.records.map((record) => ({
              id: record.id,
              recordType: record.recordType,
              recordDate: record.recordDate.toISOString(),
              diagnosis: record.diagnosis,
              treatment: record.treatment,
              medication: record.medication,
              weightKg:
                record.weightKg === null ? null : Number(record.weightKg),
              followUpDate: record.followUpDate?.toISOString() ?? null,
              remarks: record.remarks,
            })),
            vaccinations: health.vaccinations.map((vaccination) => ({
              id: vaccination.id,
              vaccineName: vaccination.vaccineName,
              doseNumber: vaccination.doseNumber,
              dateGiven: vaccination.dateGiven.toISOString(),
              nextDueDate: vaccination.nextDueDate?.toISOString() ?? null,
              status:
                vaccination.status ??
                (vaccination.nextDueDate &&
                new Date(vaccination.nextDueDate).getTime() < Date.now()
                  ? "overdue"
                  : "completed"),
            })),
          }
        : null,
    };
  });

  const initialApplications = Object.fromEntries(
    available
      .filter((animal) => animal.application)
      .map((animal) => [animal.id, animal.application!]),
  );

  return (
    <ToastProvider>
      <ChatDockProvider currentUserId={user.id}>
        <div className="lg:pl-[268px]">
          <div className="w-full px-4 pb-24 pt-5 sm:px-6 lg:pr-10 lg:pt-8">
            <main className="w-full">
              <header className="max-w-[62ch]">
                <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
                  <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
                  Adopt an animal
                </p>
                <h1 className="mt-3 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
                  Give a rescue a home.
                </h1>
                <p className="mt-4 text-[0.9375rem] leading-[1.7] text-ink/55">
                  These animals were reviewed and listed for adoption by the
                  FuRescue team. Send an application and our staff will review
                  your home and follow up with you.
                </p>
              </header>

              <AdoptAnimals
                animals={animals}
                initialApplications={initialApplications}
              />
            </main>
          </div>
        </div>
      </ChatDockProvider>
    </ToastProvider>
  );
}
