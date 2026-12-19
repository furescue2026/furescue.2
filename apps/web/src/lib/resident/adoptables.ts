import { adoptionsService, healthService, type Actor } from "@furescue/core";

import type { AdoptableAnimalRow } from "@/components/adoptions/adopt-animals";

export async function getResidentAdoptableAnimals(actor: Actor): Promise<{
  animals: AdoptableAnimalRow[];
  initialApplications: Record<
    string,
    { id: string; requestCode: string; status: string }
  >;
}> {
  const available = await adoptionsService.listAvailable(actor).catch(() => []);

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

  return { animals, initialApplications };
}
