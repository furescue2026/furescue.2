"use client";

/* eslint-disable @next/next/no-img-element */
import { Check } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { OverlayCard } from "@/components/ui/overlay-card";

import type { AnimalRow } from "./animals-types";

interface PhotoOption {
  url: string;
  caption: string | null;
  source: "primary" | "gallery";
}

/** Every photo the animal has, primary first, without duplicates. */
function photoOptions(animal: AnimalRow): PhotoOption[] {
  const seen = new Set<string>();
  const options: PhotoOption[] = [];

  if (animal.primaryPhotoUrl) {
    seen.add(animal.primaryPhotoUrl);
    options.push({ url: animal.primaryPhotoUrl, caption: null, source: "primary" });
  }

  for (const item of animal.media) {
    if (item.mediaType !== "photo" || seen.has(item.fileUrl)) continue;
    seen.add(item.fileUrl);
    options.push({ url: item.fileUrl, caption: item.caption, source: "gallery" });
  }

  return options;
}

/**
 * Lets the admin choose which of the animal's photos becomes the 3D model, so
 * one animal gets exactly one model from one deliberately picked image.
 */
export function AnimalModelPhotoPicker({
  animal,
  onClose,
  onGenerate,
}: {
  animal: AnimalRow;
  onClose: () => void;
  onGenerate: (photoUrl: string) => void;
}) {
  const photos = photoOptions(animal);
  const [selected, setSelected] = useState<string | null>(photos[0]?.url ?? null);

  return (
    <OverlayCard
      onClose={onClose}
      labelledBy="model-photo-title"
      eyebrow="3D model"
      title={`Choose a photo of ${animal.name ?? animal.animalCode}`}
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-[0.75rem] leading-[1.4] text-ink/45">
            One model per photo. Each generation uses Tripo credits.
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!selected}
              onClick={() => {
                if (selected) onGenerate(selected);
              }}
            >
              {photos.length > 1 ? "Use this photo" : "Generate 3D"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-[0.8125rem] leading-[1.55] text-ink/60">
          Pick the clearest, front-facing photo. That single image becomes the 3D model — the other
          photos stay as they are.
        </p>

        {photos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ink/[0.12] px-4 py-10 text-center text-[0.8125rem] text-ink/45">
            This animal has no photo yet. Add one first.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((photo) => {
              const active = selected === photo.url;
              return (
                <button
                  key={photo.url}
                  type="button"
                  onClick={() => setSelected(photo.url)}
                  aria-pressed={active}
                  className={`group relative aspect-square overflow-hidden rounded-xl border transition ${
                    active
                      ? "border-clay ring-2 ring-clay/40"
                      : "border-ink/[0.08] hover:border-ink/25"
                  }`}
                >
                  <img
                    src={photo.url}
                    alt={photo.caption ?? "Animal photo"}
                    className="h-full w-full object-cover"
                  />
                  {photo.source === "primary" && (
                    <span className="absolute left-2 top-2 rounded-full bg-ink/70 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wide text-paper">
                      Primary
                    </span>
                  )}
                  {active && (
                    <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-clay text-paper">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </OverlayCard>
  );
}
