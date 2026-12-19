"use client";

import {
  Box,
  CalendarDays,
  ChevronDown,
  HeartHandshake,
  MapPin,
  PawPrint,
  Stethoscope,
  Syringe,
} from "lucide-react";
import { useMemo, useState } from "react";

import { AnimalModelViewer } from "@/components/admin/animals/animal-model-viewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OverlayCard } from "@/components/ui/overlay-card";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

export interface AdoptableHealthRecord {
  id: string;
  recordType: string;
  recordDate: string;
  diagnosis: string | null;
  treatment: string | null;
  medication: string | null;
  weightKg: number | null;
  followUpDate: string | null;
  remarks: string | null;
}

export interface AdoptableVaccination {
  id: string;
  vaccineName: string;
  doseNumber: number | null;
  dateGiven: string;
  nextDueDate: string | null;
  status: string;
}

export interface AdoptableAnimalHealth {
  records: AdoptableHealthRecord[];
  vaccinations: AdoptableVaccination[];
}

export interface AdoptableAnimalRow {
  id: string;
  animalCode: string;
  name: string | null;
  species: "dog" | "cat";
  breedType: string;
  sex: string;
  estimatedAgeMonths: number | null;
  size: string | null;
  colorMarkings: string | null;
  temperament: string | null;
  description: string | null;
  primaryPhotoUrl: string | null;
  model3dUrl: string | null;
  weightKg: number | null;
  isNeutered: boolean;
  microchipNo: string | null;
  originType: string;
  intakeDate: string | null;
  createdAt: string;
  lifecycleStatus: string;
  media: { fileUrl: string }[];
  health: AdoptableAnimalHealth | null;
}

type HousingType = "house" | "apartment" | "boarding" | "other";

const HOUSING_LABELS: Record<HousingType, string> = {
  house: "House",
  apartment: "Apartment",
  boarding: "Boarding",
  other: "Other",
};

const BREED_LABELS: Record<string, string> = {
  aspin: "Aspin",
  puspin: "Puspin",
  mixed: "Mixed breed",
  other: "Other",
};

const SIZE_LABELS: Record<string, string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
};

const RECORD_TYPE_LABELS: Record<string, string> = {
  checkup: "Check-up",
  illness: "Illness",
  injury: "Injury",
  treatment: "Treatment",
  surgery: "Surgery",
  deworming: "Deworming",
  spay_neuter: "Spay / neuter",
  other: "Other",
};

const ORIGIN_LABELS: Record<string, string> = {
  rescue_report: "From a rescue report",
  community_post: "From a community post",
  surrender: "Surrendered by an owner",
  born_in_care: "Born in FuRescue care",
};

const VACCINATION_STATUS_TONES = {
  completed: "success",
  due: "warning",
  overdue: "danger",
} as const;

function ageLabel(months: number | null) {
  if (months === null || months < 0) return "Age unknown";
  if (months < 1) return "Newborn";
  if (months < 12) return `${months} mo old`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest === 0
    ? `${years} ${years === 1 ? "year" : "years"} old`
    : `${years} yr ${rest} mo old`;
}

function dateLabel(iso: string | null) {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(new Date(iso));
}

interface AdoptAnimalsProps {
  animals: AdoptableAnimalRow[];
  initialApplications: Record<
    string,
    { id: string; requestCode: string; status: string }
  >;
  variant?: "grid" | "feed";
}

export function AdoptAnimals({
  animals,
  initialApplications,
  variant = "grid",
}: AdoptAnimalsProps) {
  const toast = useToast();
  const [applications, setApplications] = useState(initialApplications);
  const [selected, setSelected] = useState<AdoptableAnimalRow | null>(null);
  const [detailAnimal, setDetailAnimal] = useState<AdoptableAnimalRow | null>(
    null,
  );
  const [openHealthId, setOpenHealthId] = useState<string | null>(null);
  const [modelAnimalId, setModelAnimalId] = useState<string | null>(null);

  const healthAnimal = openHealthId
    ? animals.find((animal) => animal.id === openHealthId) ?? null
    : null;

  const modelAnimal = modelAnimalId
    ? animals.find((animal) => animal.id === modelAnimalId) ?? null
    : null;

  function handleApplied(
    animalId: string,
    application: { id: string; requestCode: string; status: string },
  ) {
    setApplications((current) => ({ ...current, [animalId]: application }));
    setSelected(null);
    toast.success("Application submitted", {
      description: `Reference ${application.requestCode}. The City Vet team will review it.`,
    });
  }

  if (animals.length === 0) {
    return (
      <div className="mt-4 rounded-2xl border border-ink/[0.07] bg-white px-6 py-14 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-clay/10 text-clay">
          <PawPrint className="h-6 w-6" strokeWidth={1.7} />
        </span>
        <h2 className="mt-4 font-display text-xl tracking-[-0.02em] text-ink">
          No animals are open for adoption yet
        </h2>
        <p className="mx-auto mt-2 max-w-[42ch] text-[0.875rem] leading-relaxed text-ink/50">
          Animals reviewed and listed by the FuRescue team will appear here so
          you can send an adoption application.
        </p>
      </div>
    );
  }

  return (
    <>
      <div
        className={
          variant === "feed"
            ? "space-y-4"
            : "mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        }
      >
        {animals.map((animal) => {
          const application = applications[animal.id];
          const name = animal.name?.trim() || animal.animalCode;
          const image = animal.primaryPhotoUrl ?? animal.media[0]?.fileUrl ?? null;
          const listed = dateLabel(animal.intakeDate ?? animal.createdAt);
          const healthCount = animal.health
            ? animal.health.records.length + animal.health.vaccinations.length
            : 0;

          if (variant === "feed") {
            return (
              <article
                key={animal.id}
                role="button"
                tabIndex={0}
                onClick={() => setDetailAnimal(animal)}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setDetailAnimal(animal);
                  }
                }}
                aria-label={`View details for ${name}`}
                className="cursor-pointer overflow-hidden rounded-2xl border border-ink/[0.07] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04),0_8px_24px_-16px_rgba(20,30,25,0.18)] transition hover:border-ink/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/40"
              >
                <header className="flex items-start gap-3 px-4 pt-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-clay/15 text-clay">
                    <PawPrint className="h-4 w-4" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.875rem] leading-tight text-ink">
                      <span className="font-semibold">City Vet team</span>{" "}
                      <span className="text-ink/45">
                        shared an animal for adoption
                      </span>
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.75rem] text-ink/45">
                      <span>City Vet</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" strokeWidth={1.9} />
                        Mati City
                      </span>
                      {listed && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3 w-3" strokeWidth={1.9} />
                            Listed {listed}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <Badge
                    tone={application ? "success" : "info"}
                    surface="light"
                    className="shrink-0"
                  >
                    {application ? "Applied" : "For adoption"}
                  </Badge>
                </header>

                {animal.description && (
                  <p className="whitespace-pre-line px-4 pb-3 pt-3 text-[0.9375rem] leading-[1.6] text-ink/75">
                    {animal.description}
                  </p>
                )}

                {image ? (
                  <div className="relative border-y border-ink/[0.06] bg-ink/[0.03]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image}
                      alt={`${name}, ${animal.species === "dog" ? "dog" : "cat"} for adoption`}
                      className="max-h-[520px] w-full object-cover"
                      loading="lazy"
                    />
                    {animal.model3dUrl && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setModelAnimalId(animal.id);
                        }}
                        className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[0.75rem] font-semibold text-moss shadow-sm backdrop-blur transition-colors hover:bg-white"
                        aria-label={`See ${name} in 3D`}
                      >
                        <Box className="h-3.5 w-3.5" strokeWidth={2} />
                        See 3D
                      </button>
                    )}
                  </div>
                ) : null}

                <div className="px-4 py-3.5">
                  <h2 className="truncate font-display text-xl leading-tight tracking-[-0.02em] text-ink">
                    {name}
                  </h2>
                  <p className="mt-1 text-[0.8125rem] text-ink/50">
                    {animal.animalCode}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Chip>{animal.species === "dog" ? "Dog" : "Cat"}</Chip>
                    <Chip>
                      {BREED_LABELS[animal.breedType] ?? animal.breedType}
                    </Chip>
                    <Chip>{ageLabel(animal.estimatedAgeMonths)}</Chip>
                    {animal.sex !== "unknown" && (
                      <Chip>{animal.sex === "male" ? "Male" : "Female"}</Chip>
                    )}
                    {animal.size && (
                      <Chip>{SIZE_LABELS[animal.size] ?? animal.size}</Chip>
                    )}
                    {animal.isNeutered && <Chip>Neutered</Chip>}
                    {animal.health && animal.health.vaccinations.length > 0 && (
                      <Chip>Vaccinated</Chip>
                    )}
                  </div>

                  {(animal.temperament || animal.colorMarkings) && (
                    <p className="mt-3 text-[0.8125rem] leading-relaxed text-ink/50">
                      {[animal.temperament, animal.colorMarkings]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/[0.06] px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpenHealthId(animal.id);
                      }}
                      aria-haspopup="dialog"
                      className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-moss transition-colors hover:text-[#124a2c]"
                    >
                      <Stethoscope className="h-4 w-4" strokeWidth={1.9} />
                      Health record
                      <span className="rounded-full bg-moss/[0.08] px-1.5 py-0.5 text-[0.75rem] font-semibold text-moss">
                        {healthCount}
                      </span>
                    </button>
                    {application && (
                      <span className="text-[0.75rem] text-ink/40">
                        {application.requestCode}
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant={application ? "secondary" : "primary"}
                    disabled={Boolean(application)}
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelected(animal);
                    }}
                  >
                    <HeartHandshake className="h-3.5 w-3.5" strokeWidth={2} />
                    {application ? "Applied" : "Apply to adopt"}
                  </Button>
                </footer>
              </article>
            );
          }

          return (
            <article
              key={animal.id}
              role="button"
              tabIndex={0}
              onClick={() => setDetailAnimal(animal)}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setDetailAnimal(animal);
                }
              }}
              aria-label={`View details for ${name}`}
              className="flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-ink/[0.07] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)] transition hover:border-ink/15 hover:shadow-[0_16px_36px_-24px_rgba(20,30,25,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/40"
            >
              <div className="relative h-44 w-full overflow-hidden border-b border-ink/[0.06] bg-ink/[0.04]">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={image}
                    alt={`${name}, ${animal.species === "dog" ? "dog" : "cat"} for adoption`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="grid h-full w-full place-items-center text-ink/25">
                    <PawPrint className="h-8 w-8" strokeWidth={1.6} />
                  </span>
                )}
                {animal.model3dUrl && (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setModelAnimalId(animal.id);
                    }}
                    className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[0.75rem] font-semibold text-moss shadow-sm backdrop-blur transition-colors hover:bg-white"
                    aria-label={`See ${name} in 3D`}
                  >
                    <Box className="h-3.5 w-3.5" strokeWidth={2} />
                    See 3D
                  </button>
                )}
              </div>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-lg leading-tight tracking-[-0.02em] text-ink">
                      {name}
                    </h2>
                    <p className="mt-0.5 text-[0.75rem] text-ink/45">
                      {animal.animalCode}
                    </p>
                  </div>
                  <Badge
                    tone={application ? "success" : "info"}
                    surface="light"
                    className="shrink-0"
                  >
                    {application ? "Applied" : "For adoption"}
                  </Badge>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <Chip>{animal.species === "dog" ? "Dog" : "Cat"}</Chip>
                  <Chip>{BREED_LABELS[animal.breedType] ?? animal.breedType}</Chip>
                  <Chip>{ageLabel(animal.estimatedAgeMonths)}</Chip>
                  {animal.size && (
                    <Chip>{SIZE_LABELS[animal.size] ?? animal.size}</Chip>
                  )}
                  {animal.sex !== "unknown" && (
                    <Chip>{animal.sex === "male" ? "Male" : "Female"}</Chip>
                  )}
                </div>

                {animal.description && (
                  <p className="mt-3 line-clamp-3 text-[0.8125rem] leading-relaxed text-ink/55">
                    {animal.description}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.75rem] text-ink/40">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" strokeWidth={1.9} />
                    Mati City
                  </span>
                  {dateLabel(animal.intakeDate ?? animal.createdAt) && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" strokeWidth={1.9} />
                      Listed {dateLabel(animal.intakeDate ?? animal.createdAt)}
                    </span>
                  )}
                </div>

                <div className="mt-3 border-t border-ink/[0.07] pt-3">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpenHealthId(animal.id);
                    }}
                    aria-haspopup="dialog"
                    className="flex w-full items-center justify-between gap-2 rounded-lg text-left text-[0.75rem] font-medium text-moss transition-colors hover:text-[#124a2c]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Stethoscope className="h-3.5 w-3.5" strokeWidth={2} />
                      Health record
                      <span className="rounded-full bg-moss/[0.08] px-1.5 py-0.5 text-[0.75rem] font-semibold text-moss">
                        {animal.health
                          ? animal.health.records.length +
                            animal.health.vaccinations.length
                          : 0}
                      </span>
                    </span>
                    <ChevronDown
                      className="h-3.5 w-3.5 shrink-0 -rotate-90"
                      strokeWidth={2}
                    />
                  </button>
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                  {application ? (
                    <p className="text-[0.75rem] text-ink/45">
                      Application {application.requestCode}
                    </p>
                  ) : (
                    <p className="text-[0.75rem] text-ink/40">
                      Reviewed by the City Vet team
                    </p>
                  )}
                  <Button
                    size="md"
                    variant={application ? "secondary" : "primary"}
                    disabled={Boolean(application)}
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelected(animal);
                    }}
                  >
                    <HeartHandshake className="h-3.5 w-3.5" strokeWidth={2} />
                    {application ? "Applied" : "Apply to adopt"}
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {detailAnimal && (
        <AnimalDetailOverlay
          animal={detailAnimal}
          application={applications[detailAnimal.id]}
          onClose={() => setDetailAnimal(null)}
          onApply={() => {
            const animal = detailAnimal;
            setDetailAnimal(null);
            setSelected(animal);
          }}
          onSeeModel={() => {
            const animal = detailAnimal;
            setDetailAnimal(null);
            setModelAnimalId(animal.id);
          }}
        />
      )}

      {healthAnimal && (
        <OverlayCard
          onClose={() => setOpenHealthId(null)}
          labelledBy="health-record-title"
          eyebrow="Health record"
          title={healthAnimal.name?.trim() || healthAnimal.animalCode}
          titleClassName="font-display text-xl tracking-[-0.02em] text-ink"
          variant="dialog"
          panelClassName="sm:max-w-xl"
        >
          <div className="scrollbar-on-hover min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
            <HealthRecordPanel health={healthAnimal.health} />
          </div>
        </OverlayCard>
      )}

      {modelAnimal && (
        <AnimalModelViewer
          animalId={modelAnimal.id}
          title={modelAnimal.name?.trim() || modelAnimal.animalCode}
          src={`/api/animals/${modelAnimal.id}/model3d`}
          onClose={() => setModelAnimalId(null)}
        />
      )}

      {selected && (
        <AdoptionForm
          animal={selected}
          onClose={() => setSelected(null)}
          onApplied={(application) => handleApplied(selected.id, application)}
        />
      )}
    </>
  );
}

function AnimalDetailOverlay({
  animal,
  application,
  onClose,
  onApply,
  onSeeModel,
}: {
  animal: AdoptableAnimalRow;
  application?: { id: string; requestCode: string; status: string };
  onClose: () => void;
  onApply: () => void;
  onSeeModel: () => void;
}) {
  const name = animal.name?.trim() || animal.animalCode;
  const image = animal.primaryPhotoUrl ?? animal.media[0]?.fileUrl ?? null;
  const listed = dateLabel(animal.intakeDate ?? animal.createdAt);

  return (
    <OverlayCard
      onClose={onClose}
      labelledBy="adopt-detail-title"
      eyebrow="Animal details"
      title={name}
      titleClassName="font-display text-[clamp(1.6rem,3.5vw,2.15rem)] leading-none tracking-[-0.03em] text-ink"
      meta={
        <Badge tone={application ? "success" : "info"} surface="light">
          {application ? "Applied" : "For adoption"}
        </Badge>
      }
      panelClassName="max-w-[940px]"
      footer={
        <>
          <Button size="sm" variant="secondary" onClick={onClose}>
            Close
          </Button>
          {animal.model3dUrl && (
            <Button size="sm" variant="secondary" onClick={onSeeModel}>
              <Box className="h-3.5 w-3.5" strokeWidth={1.9} />
              View in 3D
            </Button>
          )}
          <Button
            size="sm"
            disabled={Boolean(application)}
            onClick={onApply}
          >
            <HeartHandshake className="h-3.5 w-3.5" strokeWidth={2} />
            {application ? "Applied" : "Apply to adopt"}
          </Button>
        </>
      }
    >
      <div className="scrollbar-on-hover min-h-0 flex-1 overflow-y-auto">
        <div className="grid md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <div className="border-b border-ink/[0.07] p-4 sm:p-5 md:border-b-0 md:border-r">
            <div className="overflow-hidden rounded-xl border border-ink/10 bg-sand">
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image}
                  alt={`${name}, ${animal.species === "dog" ? "dog" : "cat"} for adoption`}
                  className="aspect-[4/3] w-full object-cover md:aspect-[4/5]"
                />
              ) : (
                <span className="grid aspect-[4/3] w-full place-items-center text-ink/20 md:aspect-[4/5]">
                  <PawPrint className="h-10 w-10" strokeWidth={1.4} />
                </span>
              )}
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 rounded-xl border border-ink/[0.08] p-3.5">
              <DetailField label="Animal code" value={animal.animalCode} mono />
              <DetailField label="Listed" value={listed ?? "—"} />
              <DetailField
                label="Weight"
                value={
                  animal.weightKg !== null ? `${animal.weightKg} kg` : "—"
                }
              />
              <DetailField
                label="Microchip"
                value={animal.microchipNo ?? "None"}
              />
            </dl>

            <div className="mt-3 flex items-start gap-2 rounded-xl bg-sage/30 px-3.5 py-3">
              <MapPin
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-moss"
                strokeWidth={1.9}
              />
              <p className="text-[0.75rem] leading-[1.5] text-ink/55">
                In the care of the FuRescue team in Mati City. Applications are
                reviewed by the City Vet office.
              </p>
            </div>
          </div>

          <div className="min-w-0 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink/45">
                About
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/[0.05] px-2.5 py-1 text-[0.6875rem] font-medium text-ink/55">
                <CalendarDays className="h-3 w-3" strokeWidth={1.9} />
                Added {listed ?? "recently"}
              </span>
            </div>

            <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl border border-ink/[0.08] p-4">
              <DetailField label="Name" value={animal.name?.trim() || "Unnamed"} />
              <DetailField
                label="Species"
                value={animal.species === "dog" ? "Dog" : "Cat"}
              />
              <DetailField
                label="Breed"
                value={BREED_LABELS[animal.breedType] ?? animal.breedType}
              />
              <DetailField
                label="Sex"
                value={
                  animal.sex === "male"
                    ? "Male"
                    : animal.sex === "female"
                      ? "Female"
                      : "Unknown"
                }
              />
              <DetailField
                label="Age"
                value={ageLabel(animal.estimatedAgeMonths)}
              />
              <DetailField
                label="Size"
                value={
                  animal.size
                    ? (SIZE_LABELS[animal.size] ?? animal.size)
                    : "—"
                }
              />
              <DetailField
                label="Spayed / neutered"
                value={animal.isNeutered ? "Yes" : "No"}
              />
              <DetailField
                label="Came from"
                value={ORIGIN_LABELS[animal.originType] ?? "FuRescue intake"}
              />
              <DetailField
                label="Color / markings"
                value={animal.colorMarkings ?? "—"}
              />
              <DetailField
                label="Behaviour"
                value={animal.temperament ?? "—"}
              />
            </dl>

            <section className="mt-5">
              <h3 className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink/45">
                Description
              </h3>
              <p className="mt-2 whitespace-pre-line text-[0.875rem] leading-[1.7] text-ink/65">
                {animal.description ??
                  "The team has not added a public description for this animal yet."}
              </p>
            </section>

            <section className="mt-5 border-t border-ink/10 pt-4">
              <h3 className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink/45">
                <Stethoscope className="h-3.5 w-3.5" strokeWidth={1.9} />
                Health record
              </h3>
              <div className="mt-2.5">
                <HealthRecordPanel health={animal.health} />
              </div>
            </section>
          </div>
        </div>
      </div>
    </OverlayCard>
  );
}

function DetailField({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.625rem] font-semibold uppercase tracking-[0.12em] text-ink/35">
        {label}
      </dt>
      <dd
        className={`mt-1 truncate text-[0.8125rem] leading-snug text-ink/70 ${
          mono ? "font-mono text-[0.75rem] tracking-[0.02em]" : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-ink/[0.05] px-2 py-0.5 text-[0.75rem] font-medium text-ink/60">
      {children}
    </span>
  );
}

function HealthRecordPanel({ health }: { health: AdoptableAnimalHealth | null }) {
  if (
    !health ||
    (health.records.length === 0 && health.vaccinations.length === 0)
  ) {
    return (
      <p className="mt-3 rounded-xl bg-[#f7f5f0] px-3 py-2.5 text-[0.75rem] leading-relaxed text-ink/50">
        No health records have been added for this animal yet.
      </p>
    );
  }

  const latestWeight = health.records.find(
    (record) => record.weightKg !== null,
  )?.weightKg;
  const lastRecord = health.records[0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-moss/[0.07] px-2 py-0.5 text-[0.75rem] font-medium text-moss">
          <Syringe className="h-3 w-3" strokeWidth={2} />
          {health.vaccinations.length} vaccination
          {health.vaccinations.length === 1 ? "" : "s"}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-moss/[0.07] px-2 py-0.5 text-[0.75rem] font-medium text-moss">
          <Stethoscope className="h-3 w-3" strokeWidth={2} />
          {health.records.length} record
          {health.records.length === 1 ? "" : "s"}
        </span>
        {latestWeight !== null && latestWeight !== undefined && (
          <span className="inline-flex items-center rounded-full bg-ink/[0.05] px-2 py-0.5 text-[0.75rem] font-medium text-ink/55">
            {latestWeight} kg
          </span>
        )}
        {lastRecord && dateLabel(lastRecord.recordDate) && (
          <span className="inline-flex items-center gap-1 rounded-full bg-ink/[0.05] px-2 py-0.5 text-[0.75rem] font-medium text-ink/55">
            Last care {dateLabel(lastRecord.recordDate)}
          </span>
        )}
      </div>

      {health.vaccinations.length > 0 && (
        <section>
          <p className="mb-1.5 flex items-center gap-1.5 text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-ink/40">
            <Syringe className="h-3 w-3" strokeWidth={2} />
            Vaccinations
          </p>
          <ul className="space-y-1.5">
            {health.vaccinations.map((vaccination) => (
              <li
                key={vaccination.id}
                className="rounded-xl bg-[#f7f5f0] px-3 py-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 truncate text-[0.8125rem] font-medium text-ink">
                    {vaccination.vaccineName}
                    {vaccination.doseNumber
                      ? ` · dose ${vaccination.doseNumber}`
                      : ""}
                  </p>
                  <Badge
                    tone={
                      VACCINATION_STATUS_TONES[
                        vaccination.status as keyof typeof VACCINATION_STATUS_TONES
                      ] ?? "neutral"
                    }
                    surface="light"
                    className="shrink-0 text-[0.75rem]"
                  >
                    {vaccination.status}
                  </Badge>
                </div>
                <p className="mt-0.5 text-[0.75rem] text-ink/45">
                  Given {dateLabel(vaccination.dateGiven) ?? "—"}
                  {vaccination.nextDueDate
                    ? ` · Next due ${dateLabel(vaccination.nextDueDate)}`
                    : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {health.records.length > 0 && (
        <section>
          <p className="mb-1.5 flex items-center gap-1.5 text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-ink/40">
            <Stethoscope className="h-3 w-3" strokeWidth={2} />
            Medical records
          </p>
          <ul className="space-y-1.5">
            {health.records.map((record) => (
              <li
                key={record.id}
                className="rounded-xl bg-[#f7f5f0] px-3 py-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 truncate text-[0.8125rem] font-medium text-ink">
                    {RECORD_TYPE_LABELS[record.recordType] ?? record.recordType}
                  </p>
                  <span className="shrink-0 text-[0.75rem] text-ink/40">
                    {dateLabel(record.recordDate) ?? "—"}
                  </span>
                </div>
                {record.diagnosis && (
                  <p className="mt-1 text-[0.75rem] leading-relaxed text-ink/55">
                    <span className="font-medium text-ink/65">Diagnosis:</span>{" "}
                    {record.diagnosis}
                  </p>
                )}
                {record.treatment && (
                  <p className="mt-0.5 text-[0.75rem] leading-relaxed text-ink/55">
                    <span className="font-medium text-ink/65">Treatment:</span>{" "}
                    {record.treatment}
                  </p>
                )}
                {record.medication && (
                  <p className="mt-0.5 text-[0.75rem] leading-relaxed text-ink/55">
                    <span className="font-medium text-ink/65">Medication:</span>{" "}
                    {record.medication}
                  </p>
                )}
                {record.weightKg !== null && (
                  <p className="mt-0.5 text-[0.75rem] text-ink/50">
                    Weight: {record.weightKg} kg
                  </p>
                )}
                {record.followUpDate && (
                  <p className="mt-0.5 text-[0.75rem] text-ink/50">
                    Follow-up: {dateLabel(record.followUpDate)}
                  </p>
                )}
                {record.remarks && (
                  <p className="mt-0.5 text-[0.75rem] italic leading-relaxed text-ink/45">
                    {record.remarks}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

interface AdoptionFormProps {
  animal: AdoptableAnimalRow;
  onClose: () => void;
  onApplied: (application: {
    id: string;
    requestCode: string;
    status: string;
  }) => void;
}

function AdoptionForm({ animal, onClose, onApplied }: AdoptionFormProps) {
  const [housingType, setHousingType] = useState<HousingType>("house");
  const [isOwnedProperty, setIsOwnedProperty] = useState(true);
  const [hasFencedArea, setHasFencedArea] = useState(true);
  const [householdMembers, setHouseholdMembers] = useState("");
  const [hasOtherPets, setHasOtherPets] = useState(false);
  const [otherPetsDetails, setOtherPetsDetails] = useState("");
  const [priorPetExperience, setPriorPetExperience] = useState("");
  const [reasonForAdopting, setReasonForAdopting] = useState("");
  const [validIdUrl, setValidIdUrl] = useState<string | null>(null);
  const [homePhotoUrl, setHomePhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState<"validId" | "home" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const name = useMemo(
    () => animal.name?.trim() || animal.animalCode,
    [animal.animalCode, animal.name],
  );

  async function uploadPhoto(target: "validId" | "home", file: File) {
    setError(null);
    setUploading(target);

    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/community/uploads", {
        method: "POST",
        body: form,
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || !json?.ok) {
        throw new Error(json?.error?.message ?? "Could not upload the photo");
      }
      const url = json.data.url as string;
      if (target === "validId") setValidIdUrl(url);
      else setHomePhotoUrl(url);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not upload the photo",
      );
    } finally {
      setUploading(null);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;

    if (uploading) {
      setError("Please wait for your photo to finish uploading.");
      return;
    }

    const reason = reasonForAdopting.trim();
    if (reason.length < 20) {
      setError("Tell the team a little more about why you want to adopt (at least 20 characters).");
      return;
    }

    const members = householdMembers.trim();
    const count = members ? Number(members) : undefined;
    if (count !== undefined && (!Number.isInteger(count) || count < 1 || count > 50)) {
      setError("Household members must be a whole number between 1 and 50.");
      return;
    }

    setError(null);
    setSaving(true);

    try {
      const response = await fetch("/api/adoptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          animalId: animal.id,
          housingType,
          isOwnedProperty,
          hasFencedArea,
          householdMembers: count,
          hasOtherPets,
          otherPetsDetails: hasOtherPets
            ? otherPetsDetails.trim() || undefined
            : undefined,
          priorPetExperience: priorPetExperience.trim() || undefined,
          reasonForAdopting: reason,
          validIdUrl: validIdUrl ?? "",
          homePhotoUrl: homePhotoUrl ?? undefined,
        }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || !json?.ok) {
        throw new Error(
          json?.error?.message ?? "Could not submit your application",
        );
      }
      onApplied(json.data as { id: string; requestCode: string; status: string });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not submit your application",
      );
      setSaving(false);
    }
  }

  return (
    <OverlayCard
      onClose={onClose}
      labelledBy="adoption-form-title"
      eyebrow="Adoption application"
      title={`Adopt ${name}`}
      titleClassName="font-display text-xl tracking-[-0.02em] text-ink"
      variant="drawer"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="adoption-form"
            size="md"
            disabled={saving}
          >
            {saving ? "Submitting…" : "Submit application"}
          </Button>
        </>
      }
    >
      <form
        id="adoption-form"
        onSubmit={submit}
        className="scrollbar-on-hover min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5"
      >
        <Field label="Housing type" htmlFor="housingType">
          <Select
            id="housingType"
            name="housingType"
            size="compact"
            value={housingType}
            onChange={(value) => setHousingType(value as HousingType)}
            options={(Object.keys(HOUSING_LABELS) as HousingType[]).map(
              (value) => ({ value, label: HOUSING_LABELS[value] }),
            )}
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Checkbox
            checked={isOwnedProperty}
            onChange={setIsOwnedProperty}
            label="We own the property"
          />
          <Checkbox
            checked={hasFencedArea}
            onChange={setHasFencedArea}
            label="Fenced area"
          />
        </div>

        <Field label="People in the household" htmlFor="householdMembers" optional>
          <input
            id="householdMembers"
            type="number"
            min={1}
            max={50}
            value={householdMembers}
            onChange={(event) => setHouseholdMembers(event.target.value)}
            placeholder="e.g. 4"
            className="h-9 w-full rounded-lg border border-ink/[0.12] bg-white px-2.5 text-[0.8125rem] text-ink outline-none focus:border-moss/40"
          />
        </Field>

        <Checkbox
          checked={hasOtherPets}
          onChange={setHasOtherPets}
          label="Other pets at home"
        />

        {hasOtherPets && (
          <Field label="Tell us about your other pets" htmlFor="otherPetsDetails" optional>
            <input
              id="otherPetsDetails"
              value={otherPetsDetails}
              onChange={(event) => setOtherPetsDetails(event.target.value.slice(0, 255))}
              placeholder="Species, ages, and how they are cared for"
              className="h-9 w-full rounded-lg border border-ink/[0.12] bg-white px-2.5 text-[0.8125rem] text-ink outline-none focus:border-moss/40"
            />
          </Field>
        )}

        <Field label="Your experience with pets" htmlFor="priorPetExperience" optional>
          <textarea
            id="priorPetExperience"
            value={priorPetExperience}
            onChange={(event) => setPriorPetExperience(event.target.value.slice(0, 5000))}
            rows={3}
            placeholder="Tell the team about pets you have cared for before"
            className="w-full resize-none rounded-lg border border-ink/[0.12] bg-white px-2.5 py-2 text-[0.8125rem] leading-relaxed text-ink outline-none focus:border-moss/40"
          />
        </Field>

        <Field label="Why do you want to adopt?" htmlFor="reasonForAdopting">
          <textarea
            id="reasonForAdopting"
            value={reasonForAdopting}
            onChange={(event) => setReasonForAdopting(event.target.value.slice(0, 5000))}
            rows={4}
            required
            placeholder="At least 20 characters"
            className="w-full resize-none rounded-lg border border-ink/[0.12] bg-white px-2.5 py-2 text-[0.8125rem] leading-relaxed text-ink outline-none focus:border-moss/40"
          />
          <p className="mt-1 text-[0.75rem] text-ink/40">
            {reasonForAdopting.trim().length}/20 minimum characters
          </p>
        </Field>

        <PhotoField
          label="Valid ID"
          hint="Optional. JPG, PNG, or WebP up to 5 MB"
          url={validIdUrl}
          uploading={uploading === "validId"}
          onPick={(file) => void uploadPhoto("validId", file)}
          onRemove={() => setValidIdUrl(null)}
        />

        <PhotoField
          label="Photo of your home"
          url={homePhotoUrl}
          uploading={uploading === "home"}
          onPick={(file) => void uploadPhoto("home", file)}
          onRemove={() => setHomePhotoUrl(null)}
        />

        {error && (
          <p className="rounded-lg bg-[#B4462F]/10 px-3 py-2 text-[0.75rem] text-[#B4462F]">
            {error}
          </p>
        )}
      </form>
    </OverlayCard>
  );
}

function Field({
  label,
  htmlFor,
  optional,
  children,
}: {
  label: string;
  htmlFor: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1 block text-[0.75rem] font-medium text-ink/70"
      >
        {label}
        {optional && <span className="ml-1 text-ink/35">(optional)</span>}
      </label>
      {children}
    </div>
  );
}

function PhotoField({
  label,
  hint,
  url,
  uploading,
  onPick,
  onRemove,
}: {
  label: string;
  hint?: string;
  url: string | null;
  uploading: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  return (
    <div>
      <p className="mb-1 text-[0.75rem] font-medium text-ink/70">
        {label}
        {hint && <span className="ml-1 font-normal text-ink/35">({hint})</span>}
      </p>

      {url ? (
        <div className="relative h-24 w-32 overflow-hidden rounded-xl border border-ink/[0.1] bg-ink/[0.04]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={label} className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={onRemove}
            className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white/90 text-ink shadow-sm transition-colors hover:bg-white"
            aria-label={`Remove ${label}`}
          >
            ×
          </button>
        </div>
      ) : (
        <label className="flex h-24 w-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-moss/35 bg-moss/[0.05] text-[0.75rem] font-medium text-moss transition-colors hover:bg-moss/[0.09]">
          {uploading ? "Uploading…" : "Attach photo"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onPick(file);
              event.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}

function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2 rounded-lg border border-ink/[0.1] bg-white px-2.5 py-2 text-[0.8125rem] text-ink/70">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-[#1F7A4D]"
      />
      {label}
    </label>
  );
}
