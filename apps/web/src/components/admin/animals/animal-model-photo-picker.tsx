"use client";

/* eslint-disable @next/next/no-img-element */
import { Check, ImagePlus, Loader2 } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { OverlayCard } from "@/components/ui/overlay-card";

import type { AnimalRow } from "./animals-types";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface PhotoOption {
  url: string;
  caption: string | null;
  source: "primary" | "gallery" | "upload";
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
 * Lets the admin choose which of the animal's photos becomes the 3D model, or
 * attach a new photo first, so one animal gets exactly one model from one
 * deliberately picked image.
 */
export function AnimalModelPhotoPicker({
  animal,
  onClose,
  onGenerate,
  onAttached,
}: {
  animal: AnimalRow;
  onClose: () => void;
  onGenerate: (photoUrl: string) => void;
  onAttached?: (fileUrl: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const initial = photoOptions(animal);
  const [photos, setPhotos] = useState<PhotoOption[]>(initial);
  const [selected, setSelected] = useState<string | null>(initial[0]?.url ?? null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Use a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Images must be 5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const upload = new FormData();
      upload.append("file", file);
      const uploadResponse = await fetch("/api/admin/animals/upload", {
        method: "POST",
        body: upload,
      });
      const uploadJson = await uploadResponse.json().catch(() => null);
      if (!uploadResponse.ok) {
        throw new Error(uploadJson?.error?.message ?? "The image couldn't be uploaded.");
      }
      const url = uploadJson.data.url as string;

      const saveResponse = await fetch(`/api/admin/animals/${animal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ media: [{ mediaType: "photo", fileUrl: url }] }),
      });
      const saveJson = await saveResponse.json().catch(() => null);
      if (!saveResponse.ok) {
        throw new Error(saveJson?.error?.message ?? "The image couldn't be attached to this animal.");
      }

      setPhotos((current) =>
        current.some((item) => item.url === url)
          ? current
          : [...current, { url, caption: null, source: "upload" }],
      );
      setSelected(url);
      onAttached?.(url);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Something went wrong.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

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
              disabled={!selected || uploading}
              onClick={() => {
                if (selected) onGenerate(selected);
              }}
            >
              {photos.length > 1 || photos.some((photo) => photo.source === "upload")
                ? "Use this photo"
                : "Generate 3D"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-[0.8125rem] leading-[1.55] text-ink/60">
          Pick the clearest, front-facing photo. That single image becomes the 3D model — the other
          photos stay as they are. You can also attach a new photo to use for the model.
        </p>

        {photos.length === 0 && (
          <div className="rounded-xl border border-dashed border-ink/[0.12] px-4 py-6 text-center text-[0.8125rem] text-ink/45">
            This animal has no photo yet. Attach one below to generate a 3D model.
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo) => {
            const active = selected === photo.url;
            return (
              <button
                key={photo.url}
                type="button"
                disabled={uploading}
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
                {photo.source === "upload" && (
                  <span className="absolute left-2 top-2 rounded-full bg-clay/85 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wide text-paper">
                    New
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

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-ink/20 px-2 text-center text-[0.75rem] font-medium text-ink/50 transition hover:border-clay hover:bg-clay/[0.04] hover:text-clay disabled:cursor-wait disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
            ) : (
              <ImagePlus className="h-4 w-4" strokeWidth={1.9} />
            )}
            {uploading ? "Attaching…" : "Attach new image"}
            <span className="text-[0.6875rem] font-normal text-ink/35">JPG, PNG, WebP · 5 MB</span>
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />

        {error && (
          <p className="rounded-lg border border-[#b45309]/25 bg-[#b45309]/[0.06] px-3 py-2 text-[0.75rem] text-[#7a3e06]">
            {error}
          </p>
        )}
      </div>
    </OverlayCard>
  );
}
