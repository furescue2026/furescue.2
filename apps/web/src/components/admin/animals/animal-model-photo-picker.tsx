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
  const [selected, setSelected] = useState<string | null>(null);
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
      fullScreen
      onClose={onClose}
      labelledBy="model-photo-title"
      eyebrow="3D model"
      title={`Choose a photo of ${animal.name ?? animal.animalCode}`}
      footer={
        <div className="flex flex-1 items-center justify-between gap-3 sm:flex-1">
          <p className="text-[0.75rem] leading-[1.4] text-ink/45">
            The 3D model uses only the newly attached photo. Each generation uses Tripo credits.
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
              Generate 3D
            </Button>
          </div>
        </div>
      }
    >
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
        <p className="text-[0.8125rem] leading-[1.55] text-ink/60">
          Report images are for reference only and cannot be used for the 3D model. Attach a new,
          clear, front-facing photo on the right — that single image becomes the 3D model.
        </p>

        {error && (
          <p className="rounded-lg border border-[#b45309]/25 bg-[#b45309]/[0.06] px-3 py-2 text-[0.75rem] text-[#7a3e06]">
            {error}
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-xl border border-ink/[0.08] p-3 sm:p-4">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
              Report images
            </p>
            <p className="mt-1 text-[0.75rem] text-ink/45">Reference only — not used for 3D.</p>
            {photos.filter((photo) => photo.source !== "upload").length === 0 ? (
              <div className="mt-3 rounded-lg border border-dashed border-ink/[0.12] px-3 py-6 text-center text-[0.75rem] text-ink/45">
                This animal has no report photos on file.
              </div>
            ) : (
              <div className="mt-3 grid max-h-64 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                {photos
                  .filter((photo) => photo.source !== "upload")
                  .map((photo) => (
                    <div
                      key={photo.url}
                      className="relative aspect-square overflow-hidden rounded-lg border border-ink/[0.08]"
                    >
                      <img
                        src={photo.url}
                        alt={photo.caption ?? "Report photo"}
                        className="h-full w-full object-cover"
                      />
                      {photo.source === "primary" && (
                        <span className="absolute left-1 top-1 rounded-full bg-ink/70 px-1.5 py-0.5 text-[0.5rem] font-semibold uppercase tracking-wide text-paper">
                          Primary
                        </span>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-ink/[0.08] p-3 sm:p-4">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
              3D model photo
            </p>
            <p className="mt-1 text-[0.75rem] text-ink/45">
              Attach a new photo — this becomes the 3D model.
            </p>
            <div className="mt-3 flex flex-wrap items-start gap-3">
              {photos
                .filter((photo) => photo.source === "upload")
                .map((photo) => {
                  const active = selected === photo.url;
                  return (
                    <button
                      key={photo.url}
                      type="button"
                      disabled={uploading}
                      onClick={() => setSelected(photo.url)}
                      aria-pressed={active}
                      className={`relative h-28 w-28 shrink-0 overflow-hidden rounded-lg border transition ${
                        active
                          ? "border-clay ring-2 ring-clay/40"
                          : "border-ink/[0.08] hover:border-ink/25"
                      }`}
                    >
                      <img
                        src={photo.url}
                        alt={photo.caption ?? "New photo for 3D model"}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-1 top-1 rounded-full bg-clay/85 px-1.5 py-0.5 text-[0.5rem] font-semibold uppercase tracking-wide text-paper">
                        New
                      </span>
                      {active && (
                        <span className="absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-clay text-paper">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}

              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="flex h-28 w-28 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-ink/20 px-2 text-center text-[0.6875rem] font-medium text-ink/50 transition hover:border-clay hover:bg-clay/[0.04] hover:text-clay disabled:cursor-wait disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                ) : (
                  <ImagePlus className="h-4 w-4" strokeWidth={1.9} />
                )}
                {uploading
                  ? "Attaching…"
                  : selected
                    ? "Replace image"
                    : "Attach new image"}
                <span className="text-[0.5625rem] font-normal text-ink/35">
                  JPG, PNG, WebP · 5 MB
                </span>
              </button>
            </div>
          </section>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </div>
    </OverlayCard>
  );
}
