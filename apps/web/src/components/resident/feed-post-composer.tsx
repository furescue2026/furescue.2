"use client";

import { ImagePlus, Loader2, PlusCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Combobox } from "@/components/ui/combobox";
import { FormAlert } from "@/components/ui/form-alert";
import { OverlayCard } from "@/components/ui/overlay-card";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/ui/user-avatar";
import { breedsForSpecies } from "@/lib/breeds";

const MAX_PHOTOS = 4;

type Species = "dog" | "cat";
type Sex = "male" | "female" | "unknown";
type Size = "small" | "medium" | "large";
type FieldErrors = Partial<Record<"name" | "breedType" | "age" | "description", string>>;

const EMPTY_FORM = {
  name: "",
  species: "dog" as Species,
  breedType: "",
  sex: "unknown" as Sex,
  age: "",
  size: "medium" as Size,
  colorMarkings: "",
  temperament: "",
  description: "",
};

const SPECIES_LABELS: Record<Species, string> = { dog: "Dog", cat: "Cat" };
const SEX_LABELS: Record<Sex, string> = {
  male: "Male",
  female: "Female",
  unknown: "Unknown",
};
const SIZE_LABELS: Record<Size, string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
};

const inputClass =
  "w-full rounded-lg border border-ink/12 bg-white px-2.5 py-2 text-[0.8125rem] text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-clay/50 focus:ring-2 focus:ring-clay/20 disabled:cursor-not-allowed disabled:opacity-60";

export function FeedPostComposer({
  userName,
  userPhotoUrl,
}: {
  userName: string;
  userPhotoUrl: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <>
      <div className="mb-4 flex items-center gap-3 rounded-2xl border border-ink/[0.07] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(20,30,25,0.04),0_8px_24px_-16px_rgba(20,30,25,0.18)]">
        <UserAvatar
          src={userPhotoUrl}
          className="h-10 w-10 shrink-0"
          fallbackClassName="bg-clay/15 text-clay"
          iconClassName="h-4 w-4"
        />
        <p className="min-w-0 flex-1 text-[0.8125rem] leading-snug text-ink/55">
          <span className="font-semibold text-ink">{userName}</span>, help an
          animal find a home in Mati City.
        </p>
        <button
          type="button"
          onClick={() => {
            setNotice(null);
            setOpen(true);
          }}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-[0.8125rem] font-medium text-paper transition-colors hover:bg-moss focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/40"
        >
          <PlusCircle className="h-4 w-4" strokeWidth={1.9} />
          Post
        </button>
      </div>

      {notice && (
        <FormAlert message={notice} variant="success" className="mb-4" />
      )}

      {open && (
        <PostComposerDialog
          onClose={() => setOpen(false)}
          onSubmitted={() => {
            setOpen(false);
            setNotice(
              "Your post was submitted. The City Vet team will review it before it appears publicly.",
            );
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function PostComposerDialog({
  onClose,
  onSubmitted,
}: {
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const remaining = MAX_PHOTOS - photos.length;
  const busy = submitting || uploading;

  function update<K extends keyof typeof EMPTY_FORM>(
    key: K,
    value: (typeof EMPTY_FORM)[K],
  ) {
    setError(null);
    if (
      key === "name" ||
      key === "breedType" ||
      key === "age" ||
      key === "description"
    ) {
      const field = key as "name" | "breedType" | "age" | "description";
      setErrors((current) => {
        if (!current[field]) return current;
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
    setForm((current) => ({ ...current, [key]: value }));
  }

  function close() {
    if (busy) return;
    onClose();
  }

  function removePhoto(index: number) {
    setError(null);
    setPhotos((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  async function addPhotos(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || uploading || submitting) return;

    const slots = MAX_PHOTOS - photos.length;
    if (slots <= 0) return;

    setError(null);
    setUploading(true);

    try {
      for (const file of Array.from(fileList).slice(0, slots)) {
        const body = new FormData();
        body.append("file", file);
        const response = await fetch("/api/community/uploads", {
          method: "POST",
          body,
        });
        const json = await response.json().catch(() => null);
        if (!response.ok || !json?.ok) {
          throw new Error(json?.error?.message ?? "Could not upload that photo");
        }
        const url = json.data.url as string;
        setPhotos((current) =>
          current.length >= MAX_PHOTOS || current.includes(url)
            ? current
            : [...current, url],
        );
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "We couldn't upload that photo. Please try again.",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    const name = form.name.trim();
    const breedType = form.breedType.trim();
    const description = form.description.trim();
    const age = form.age.trim() === "" ? undefined : Number(form.age);

    const nextErrors: FieldErrors = {};
    if (!name) {
      nextErrors.name = "Give the animal a name or a short nickname.";
    }
    if (!breedType) {
      nextErrors.breedType = "Choose or type a breed.";
    }
    if (description.length < 20) {
      nextErrors.description =
        "Write at least a couple of sentences so adopters know the animal.";
    }
    if (age !== undefined && (!Number.isInteger(age) || age < 0 || age > 600)) {
      nextErrors.age = "Enter whole months between 0 and 600, or leave it blank.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          species: form.species,
          breedType,
          sex: form.sex,
          estimatedAgeMonths: age,
          size: form.size,
          colorMarkings: form.colorMarkings.trim() || undefined,
          temperament: form.temperament.trim() || undefined,
          description,
          media: photos.map((fileUrl, sortOrder) => ({
            mediaType: "photo",
            fileUrl,
            sortOrder,
          })),
        }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || !json?.ok) {
        throw new Error(
          json?.error?.message ?? "Could not submit the adoption post",
        );
      }
      setSubmitting(false);
      onSubmitted();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "We couldn't submit your adoption post.",
      );
      setSubmitting(false);
    }
  }

  return (
    <OverlayCard
      onClose={close}
      labelledBy="feed-post-composer-title"
      eyebrow="Community post"
      title="Post an animal"
      titleClassName="font-display text-[1.5rem] leading-none tracking-[-0.02em] text-ink"
      panelClassName="max-w-[620px]"
      closeLabel="Close the adoption post form"
      footer={
        <>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="inline-flex h-9 items-center justify-center rounded-full border border-ink/15 px-4 text-[0.8125rem] font-medium text-ink/70 transition-colors hover:border-ink/30 hover:text-ink disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="feed-post-form"
            disabled={busy}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-ink px-5 text-[0.8125rem] font-medium text-paper transition-colors hover:bg-moss disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                Submitting…
              </>
            ) : uploading ? (
              "Uploading photos…"
            ) : (
              "Submit for review"
            )}
          </button>
        </>
      }
    >
      <form
        id="feed-post-form"
        onSubmit={handleSubmit}
        className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5"
      >
        <p className="text-[0.75rem] leading-relaxed text-ink/45">
          Reviewed by the City Vet team before it appears publicly.
        </p>

        <FormSection
          label="Photos"
          hint={`Add up to ${MAX_PHOTOS}. The first photo becomes the cover.`}
        >
          <div className="grid grid-cols-4 gap-2">
            {photos.map((url, index) => (
              <div
                key={`${url}-${index}`}
                className="relative aspect-square overflow-hidden rounded-lg border border-ink/10 bg-ink/[0.03]"
              >
                <img
                  src={url}
                  alt={`Photo ${index + 1}`}
                  className="h-full w-full object-cover"
                />
                {index === 0 && (
                  <span className="absolute left-1 top-1 rounded-full bg-paper/90 px-1.5 py-0.5 text-[0.5625rem] font-semibold uppercase tracking-wide text-moss">
                    Cover
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removePhoto(index)}
                  disabled={busy}
                  aria-label={`Remove photo ${index + 1}`}
                  className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-white/90 text-ink/60 shadow-sm transition-colors hover:bg-white hover:text-ink disabled:opacity-50"
                >
                  <X className="h-3 w-3" strokeWidth={2} />
                </button>
              </div>
            ))}

            {remaining > 0 && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
                className="grid aspect-square place-items-center rounded-lg border border-dashed border-ink/20 bg-ink/[0.02] text-center text-[0.6875rem] font-medium text-moss transition-colors hover:border-moss/40 hover:bg-moss/[0.04] disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2} />
                ) : (
                  <span className="flex flex-col items-center gap-1">
                    <ImagePlus className="h-4 w-4" strokeWidth={1.9} />
                    Add photo
                  </span>
                )}
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            onChange={(event) => void addPhotos(event.target.files)}
          />
          <p className="text-[0.6875rem] text-ink/40">
            {photos.length} of {MAX_PHOTOS} photos
          </p>
        </FormSection>

        <FormSection label="The basics">
          <Field label="Name" required error={errors.name}>
            <input
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="e.g. Bantay"
              maxLength={60}
              className={inputClass}
            />
          </Field>

          <ChoiceGroup
            label="Species"
            options={["dog", "cat"] as const}
            selected={form.species}
            labelFor={(value) => SPECIES_LABELS[value]}
            onSelect={(value) => {
              if (value === form.species) return;
              update("species", value);
              update("breedType", "");
            }}
          />

          <Field
            label="Breed"
            required
            error={errors.breedType}
            hint={`Type a breed or choose from the ${form.species} list.`}
          >
            <Combobox
              value={form.breedType}
              onChange={(value) => update("breedType", value)}
              options={breedsForSpecies(form.species)}
              placeholder={`Type or select a ${form.species} breed`}
            />
          </Field>
        </FormSection>

        <FormSection label="Details">
          <ChoiceGroup
            label="Sex"
            options={["male", "female", "unknown"] as const}
            selected={form.sex}
            labelFor={(value) => SEX_LABELS[value]}
            onSelect={(value) => update("sex", value)}
          />

          <Field label="Age" hint="Leave blank if you're not sure." error={errors.age}>
            <div className="flex overflow-hidden rounded-lg border border-ink/12 bg-white focus-within:border-clay/50 focus-within:ring-2 focus-within:ring-clay/20">
              <input
                value={form.age}
                onChange={(event) =>
                  update("age", event.target.value.replace(/[^0-9]/g, ""))
                }
                placeholder="e.g. 14"
                inputMode="numeric"
                maxLength={3}
                className="min-w-0 flex-1 bg-transparent px-2.5 py-2 text-[0.8125rem] text-ink outline-none placeholder:text-ink/35"
              />
              <span className="flex items-center border-l border-ink/10 bg-ink/[0.02] px-2.5 text-[0.75rem] text-ink/45">
                months
              </span>
            </div>
          </Field>

          <ChoiceGroup
            label="Size"
            options={["small", "medium", "large"] as const}
            selected={form.size}
            labelFor={(value) => SIZE_LABELS[value]}
            onSelect={(value) => update("size", value)}
          />
        </FormSection>

        <FormSection label="Story">
          <Field label="About this animal" required error={errors.description}>
            <Textarea
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder="Where you found the animal, how it behaves, and what kind of home would suit it."
              rows={5}
              maxLength={2000}
              className="text-[0.8125rem]"
            />
            <p className="text-right text-[0.6875rem] text-ink/40">
              {form.description.length}/2000
            </p>
          </Field>
        </FormSection>

        <FormSection label="Extra details">
          <Field label="Color and markings">
            <input
              value={form.colorMarkings}
              onChange={(event) => update("colorMarkings", event.target.value)}
              placeholder="e.g. Brown with a white chest"
              maxLength={150}
              className={inputClass}
            />
          </Field>

          <Field label="Temperament">
            <input
              value={form.temperament}
              onChange={(event) => update("temperament", event.target.value)}
              placeholder="e.g. Friendly, good with children"
              maxLength={255}
              className={inputClass}
            />
          </Field>
        </FormSection>

        {error && <FormAlert message={error} />}
      </form>
    </OverlayCard>
  );
}

function FormSection({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-clay">
          {label}
        </h3>
        {hint && <p className="text-[0.6875rem] text-ink/40">{hint}</p>}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[0.75rem] font-medium text-ink/70">
        {label}
        {required && <span className="text-clay"> *</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[0.6875rem] text-ink/40">{hint}</p>}
      {error && (
        <p role="alert" className="text-[0.6875rem] text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}

function ChoiceGroup<T extends string>({
  label,
  options,
  selected,
  labelFor,
  onSelect,
}: {
  label: string;
  options: readonly T[];
  selected: T;
  labelFor: (value: T) => string;
  onSelect: (value: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[0.75rem] font-medium text-ink/70">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = option === selected;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(option)}
              className={`rounded-full border px-3 py-1.5 text-[0.75rem] font-medium transition-colors ${
                active
                  ? "border-ink bg-ink text-paper"
                  : "border-ink/12 bg-white text-ink/60 hover:border-ink/25 hover:text-ink"
              }`}
            >
              {labelFor(option)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
