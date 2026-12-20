"use client";

import {
  CheckCircle2,
  Loader2,
  MapPin,
  Maximize2,
  Minus,
  PawPrint,
  Plus,
  RotateCw,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { PhoneInput } from "@/components/ui/phone-input";
import { Select } from "@/components/ui/select";
import {
  barangayCenter,
  inferBarangay,
  MATI_BARANGAYS,
} from "@/lib/barangay-location";
import { breedsForSpecies } from "@/lib/breeds";

import { ReportLocationMap } from "./report-location-map";

type ReportType = "stray" | "injured" | "abandoned";
type Species = "dog" | "cat" | "unknown";
type Urgency = "low" | "medium" | "high" | "critical";

const REPORT_TYPE_OPTIONS: Array<{ value: ReportType; label: string }> = [
  { value: "stray", label: "Stray" },
  { value: "injured", label: "Injured" },
  { value: "abandoned", label: "Abandoned" },
];

const SPECIES_OPTIONS: Array<{ value: Species; label: string }> = [
  { value: "dog", label: "Dog" },
  { value: "cat", label: "Cat" },
  { value: "unknown", label: "Not sure" },
];

const URGENCY_OPTIONS: Array<{
  value: Urgency;
  label: string;
  className: string;
  activeClassName: string;
}> = [
  {
    value: "low",
    label: "Low",
    className: "border-ink/15 text-ink/60",
    activeClassName: "border-ink/40 bg-ink/[0.06] text-ink",
  },
  {
    value: "medium",
    label: "Medium",
    className: "border-clay/30 text-clay",
    activeClassName: "border-clay bg-clay/[0.1] text-clay",
  },
  {
    value: "high",
    label: "High",
    className: "border-[#c4791b]/35 text-[#a3610f]",
    activeClassName: "border-[#c4791b] bg-[#c4791b]/12 text-[#8a520c]",
  },
  {
    value: "critical",
    label: "Critical",
    className: "border-[#b4462f]/35 text-[#b4462f]",
    activeClassName: "border-[#b4462f] bg-[#b4462f]/12 text-[#8f3422]",
  },
];

const MAX_MEDIA = 4;

interface UploadedMedia {
  url: string;
  mediaType: "photo" | "video";
}

interface CreatedReport {
  id: string;
  reportCode: string;
  status: string;
}

interface BarangayOption {
  id: number;
  name: string;
}

export function ReportForm({
  defaultBarangayId,
}: {
  defaultBarangayId?: number;
}) {
  const [reportType, setReportType] = useState<ReportType>("stray");
  const [species, setSpecies] = useState<Species>("dog");
  const [breed, setBreed] = useState("");
  const [reporterPhone, setReporterPhone] = useState("");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [phoneKey, setPhoneKey] = useState(0);
  const [urgency, setUrgency] = useState<Urgency>("medium");
  const [animalCount, setAnimalCount] = useState(1);
  const [description, setDescription] = useState("");
  const [landmark, setLandmark] = useState("");
  const [barangays, setBarangays] = useState<BarangayOption[]>(MATI_BARANGAYS);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [mapExpanded, setMapExpanded] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<UploadedMedia[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedReport | null>(null);

  useEffect(() => {
    let active = true;

    fetch("/api/barangays")
      .then((response) => response.json())
      .then((json) => {
        if (!active || !json?.ok) return;
        const list = json.data.barangays as BarangayOption[];
        if (list.length > 0) setBarangays(list);
      })
      .catch(() => {
        // Offline or endpoint down: keep the local Mati list.
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mapExpanded) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMapExpanded(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [mapExpanded]);

  const descriptionReady = description.trim().length >= 10;
  const hasLocation =
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude)) &&
    latitude.trim() !== "" &&
    longitude.trim() !== "";
  const detectedBarangay = hasLocation
    ? inferBarangay(Number(latitude), Number(longitude), barangays)
    : null;
  const breedReady = species === "unknown" || breed.trim().length > 0;
  const phoneReady =
    phoneDigits.length === 0 || /^09\d{9}$/.test(phoneDigits);
  const canSubmit =
    descriptionReady &&
    breedReady &&
    phoneReady &&
    hasLocation &&
    !submitting &&
    !uploading;

  function setCoordinates(nextLatitude: number, nextLongitude: number) {
    setLatitude(nextLatitude.toFixed(6));
    setLongitude(nextLongitude.toFixed(6));
    setLocationError(null);
  }

  function selectBarangay(barangayId: string) {
    const barangay = barangays.find((item) => String(item.id) === barangayId);
    if (!barangay) return;
    const center = barangayCenter(barangay.name);
    if (center) setCoordinates(center.latitude, center.longitude);
  }

  function locate() {
    setLocationError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError(
        "This browser can't detect your location. Enter it manually below.",
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoordinates(
          position.coords.latitude,
          position.coords.longitude,
        );
        setLocating(false);
      },
      () => {
        setLocationError(
          "We couldn't get your location. Allow location access or enter it manually.",
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function addMedia(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || uploading) return;

    const remaining = MAX_MEDIA - photos.length;
    if (remaining <= 0) return;

    setError(null);
    setUploading(true);

    try {
      for (const file of Array.from(fileList).slice(0, remaining)) {
        const form = new FormData();
        form.append("file", file);
        const response = await fetch("/api/community/uploads", {
          method: "POST",
          body: form,
        });
        const json = await response.json().catch(() => null);
        if (!response.ok || !json?.ok) {
          throw new Error(json?.error?.message ?? "Could not upload that file");
        }
        const mediaType = file.type.startsWith("video/") ? "video" : "photo";
        setPhotos((current) => [
          ...current,
          { url: json.data.url as string, mediaType },
        ]);
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not upload that file",
      );
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;

    if (description.trim().length < 10) {
      setError("Please describe the situation (at least 10 characters).");
      return;
    }
    if (!hasLocation) {
      setError("We need a location before sending the report.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportType,
          species,
          breed: species === "unknown" ? undefined : breed.trim() || undefined,
          reporterPhone: reporterPhone || undefined,
          urgencyLevel: urgency,
          animalCount,
          description: description.trim(),
          locationLandmark: landmark.trim() || undefined,
          barangayId: detectedBarangay?.id ?? defaultBarangayId,
          latitude: Number(latitude),
          longitude: Number(longitude),
          media: photos.map((item) => ({
            mediaType: item.mediaType,
            fileUrl: item.url,
          })),
        }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || !json?.ok) {
        throw new Error(json?.error?.message ?? "Could not submit the report");
      }
      setCreated(json.data as CreatedReport);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not submit the report",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function reportAnother() {
    setReportType("stray");
    setSpecies("dog");
    setBreed("");
    setReporterPhone("");
    setPhoneDigits("");
    setPhoneKey((key) => key + 1);
    setUrgency("medium");
    setAnimalCount(1);
    setDescription("");
    setLandmark("");
    setPhotos([]);
    setCreated(null);
    setError(null);
  }

  if (created) {
    return (
      <div className="mt-6 overflow-hidden rounded-3xl border border-moss/15 bg-gradient-to-br from-[#E7F4EB] to-[#D6EBDD] px-6 py-12 text-center sm:px-10">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-moss text-paper">
          <CheckCircle2 className="h-7 w-7" strokeWidth={2} />
        </span>
        <p className="mt-5 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-clay">
          Report received
        </p>
        <p className="mt-2 font-display text-[2rem] leading-none tracking-[-0.03em] text-ink">
          {created.reportCode}
        </p>
        <p className="mx-auto mt-3 max-w-[46ch] text-[0.875rem] leading-[1.7] text-ink/55">
          The City Vet team will verify it, then dispatch a rescuer. Keep the
          reference code in case you need to follow up.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Button size="md" onClick={reportAnother}>
            <PawPrint className="h-3.5 w-3.5" strokeWidth={2} />
            Report another animal
          </Button>
          <a
            href="/reports"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink/12 bg-white px-3 text-[0.75rem] font-medium text-ink/70 transition-colors hover:border-ink/25 hover:text-ink"
          >
            View my reports
          </a>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start"
    >
      <div className="space-y-5 rounded-2xl border border-ink/[0.07] bg-white p-5 sm:p-6">
        <Field
          label="Pin the location"
          hint="Tap the map or drag the pin to mark exactly where you saw the animal."
        >
          <div className="relative">
            <ReportLocationMap
              latitude={latitude}
              longitude={longitude}
              onChange={setCoordinates}
            />
            <button
              type="button"
              aria-label="Open full-screen map"
              onClick={() => setMapExpanded(true)}
              className="absolute left-2 top-2 z-[1000] grid h-9 w-9 place-items-center rounded-lg border border-ink/10 bg-white/95 text-ink shadow-sm transition-colors hover:bg-white"
            >
              <Maximize2 className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </Field>

        <Field
          label="Barangay"
          hint="Detected from the pin. Choose a barangay to move the pin to its center."
        >
          <Select
            name="barangayId"
            options={barangays.map((barangay) => ({
              value: String(barangay.id),
              label: barangay.name,
            }))}
            value={detectedBarangay ? String(detectedBarangay.id) : ""}
            placeholder={
              hasLocation
                ? "Detecting barangay…"
                : "Select barangay"
            }
            onChange={selectBarangay}
          />
        </Field>

        <Field label="What did you see?">
          <div className="grid grid-cols-3 gap-2">
            {REPORT_TYPE_OPTIONS.map((option) => {
              const active = reportType === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setReportType(option.value)}
                  aria-pressed={active}
                  className={`flex h-14 items-center justify-center rounded-xl border px-2 text-[0.8125rem] font-medium transition-colors ${
                    active
                      ? "border-moss bg-moss/[0.08] text-[#165B37]"
                      : "border-ink/12 bg-white text-ink/65 hover:border-ink/25 hover:text-ink"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Species">
            <div className="flex flex-wrap gap-2">
              {SPECIES_OPTIONS.map((option) => {
                const active = species === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      if (option.value === species) return;
                      setSpecies(option.value);
                      setBreed("");
                    }}
                    aria-pressed={active}
                    className={`rounded-full border px-3.5 py-2 text-[0.75rem] font-medium transition-colors ${
                      active
                        ? "border-[#165B37] bg-[#165B37] text-paper"
                        : "border-ink/12 bg-white text-ink/60 hover:border-ink/25 hover:text-ink"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="How urgent is it?">
            <div className="flex flex-wrap gap-2">
              {URGENCY_OPTIONS.map((option) => {
                const active = urgency === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setUrgency(option.value)}
                    aria-pressed={active}
                    className={`rounded-full border px-3.5 py-2 text-[0.75rem] font-medium transition-colors ${
                      active ? option.activeClassName : option.className
                    } hover:opacity-80`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </Field>
        </div>

        {species !== "unknown" && (
          <Field
            label="Breed"
            hint={`Required. Type a breed or choose from the ${species} list — pick “Unknown breed” if you're not sure.`}
          >
            <Combobox
              value={breed}
              onChange={setBreed}
              options={breedsForSpecies(species)}
              placeholder={`Type or select a ${species} breed`}
            />
          </Field>
        )}

        <Field label="How many animals?">
          <div className="inline-flex items-center gap-4 rounded-full border border-ink/12 bg-white px-2 py-1.5">
            <button
              type="button"
              aria-label="Fewer animals"
              onClick={() => setAnimalCount((count) => Math.max(1, count - 1))}
              className="grid h-8 w-8 place-items-center rounded-full bg-moss/[0.1] text-[#165B37] transition-colors hover:bg-moss/[0.18]"
            >
              <Minus className="h-4 w-4" strokeWidth={2.2} />
            </button>
            <span className="min-w-6 text-center text-[0.9375rem] font-semibold tabular-nums text-ink">
              {animalCount}
            </span>
            <button
              type="button"
              aria-label="More animals"
              onClick={() => setAnimalCount((count) => Math.min(50, count + 1))}
              className="grid h-8 w-8 place-items-center rounded-full bg-moss/[0.1] text-[#165B37] transition-colors hover:bg-moss/[0.18]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
        </Field>

        <Field label="Describe the situation">
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value.slice(0, 5000))}
            rows={4}
            placeholder="Injured dog near the barangay hall, limping and thin."
            className="w-full resize-none rounded-xl border border-ink/12 bg-white px-3.5 py-2.5 text-[0.875rem] leading-relaxed text-ink outline-none placeholder:text-ink/35 focus:border-moss/40"
          />
          <p className="mt-1 text-[0.75rem] text-ink/40">
            {description.trim().length}/10 characters minimum
          </p>
        </Field>

        <Field
          label="Photos & videos (optional)"
          hint={`Add up to ${MAX_MEDIA} photos or videos so responders know what to expect.`}
        >
          <div className="flex flex-wrap gap-2.5">
            {photos.map((item) => (
              <div
                key={item.url}
                className="relative h-20 w-20 overflow-hidden rounded-xl border border-ink/10 bg-ink/[0.04]"
              >
                {item.mediaType === "video" ? (
                  <video
                    src={item.url}
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )}
                <button
                  type="button"
                  aria-label="Remove attachment"
                  onClick={() =>
                    setPhotos((current) =>
                      current.filter((media) => media.url !== item.url),
                    )
                  }
                  className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/80"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.2} />
                </button>
              </div>
            ))}

            {photos.length < MAX_MEDIA && (
              <label className="grid h-20 w-20 cursor-pointer place-items-center rounded-xl border border-dashed border-ink/20 bg-ink/[0.02] text-ink/45 transition-colors hover:border-moss/40 hover:text-moss">
                {uploading ? (
                  <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2} />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-[0.75rem] font-medium">
                    <Plus className="h-4 w-4" strokeWidth={2} />
                    Add
                  </span>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                  multiple
                  className="sr-only"
                  disabled={uploading}
                  onChange={(event) => {
                    void addMedia(event.target.files);
                    event.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
          <p className="mt-1 text-[0.75rem] text-ink/40">
            {photos.length} of {MAX_MEDIA} attachments
          </p>
        </Field>

        <Field label="Nearest landmark (optional)">
          <input
            value={landmark}
            onChange={(event) => setLandmark(event.target.value.slice(0, 255))}
            placeholder="Beside the sari-sari store on Rizal Street"
            className="h-10 w-full rounded-xl border border-ink/12 bg-white px-3.5 text-[0.875rem] text-ink outline-none placeholder:text-ink/35 focus:border-moss/40"
          />
        </Field>

        <Field
          label="Contact number (optional)"
          hint="So the rescue team can reach you about this report."
        >
          <PhoneInput
            key={phoneKey}
            name="reporterPhone"
            id="reporter-phone"
            onChange={(e164, digits) => {
              setReporterPhone(e164);
              setPhoneDigits(digits);
            }}
          />
        </Field>
      </div>

      {mapExpanded && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-ink/60 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Pin the report location"
        >
          <div className="flex h-[88dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="text-[0.8125rem] font-semibold text-ink">
                  Pin the location
                </p>
                <p className="mt-0.5 truncate text-[0.75rem] text-ink/50">
                  {hasLocation
                    ? `${Number(latitude).toFixed(5)}, ${Number(longitude).toFixed(5)}`
                    : "Waiting for your location"}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close full-screen map"
                onClick={() => setMapExpanded(false)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-moss/[0.1] text-ink transition-colors hover:bg-moss/[0.18]"
              >
                <X className="h-4 w-4" strokeWidth={2.2} />
              </button>
            </div>
            <div className="min-h-0 flex-1 p-3 sm:p-4">
              <ReportLocationMap
                latitude={latitude}
                longitude={longitude}
                onChange={setCoordinates}
                className="h-full min-h-[300px] rounded-xl"
              />
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-ink/10 px-4 py-3 sm:px-5">
              <p className="text-[0.75rem] leading-relaxed text-ink/50">
                Tap the map or drag the pin, then close to keep it.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() => setMapExpanded(false)}
              >
                Use this location
              </Button>
            </div>
          </div>
        </div>
      )}

      <aside className="scrollbar-on-hover space-y-4 xl:sticky xl:top-[96px] xl:max-h-[calc(100dvh-120px)] xl:overflow-y-auto xl:overscroll-contain xl:pr-1">
        <section className="rounded-2xl border border-ink/[0.07] bg-white p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-moss/[0.1] text-[#165B37]">
              <MapPin className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <p className="text-[0.8125rem] font-semibold text-ink">
              Exact location
            </p>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="md"
            className="mt-3 w-full"
            onClick={locate}
            disabled={locating}
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
            ) : (
              <MapPin className="h-3.5 w-3.5" strokeWidth={2} />
            )}
            {locating ? "Finding you…" : "Use my current location"}
          </Button>

          {hasLocation && (
            <p className="mt-2 text-[0.75rem] text-ink/45">
              {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
            </p>
          )}
          {locationError && (
            <p className="mt-2 text-[0.75rem] leading-relaxed text-[#B4462F]">
              {locationError}
            </p>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-[0.75rem] font-medium uppercase tracking-[0.1em] text-ink/40">
              Latitude
              <input
                value={latitude}
                onChange={(event) => setLatitude(event.target.value)}
                inputMode="decimal"
                placeholder="6.9536"
                className="mt-1 h-9 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-[0.8125rem] font-normal normal-case tracking-normal text-ink outline-none focus:border-moss/40"
              />
            </label>
            <label className="text-[0.75rem] font-medium uppercase tracking-[0.1em] text-ink/40">
              Longitude
              <input
                value={longitude}
                onChange={(event) => setLongitude(event.target.value)}
                inputMode="decimal"
                placeholder="126.2167"
                className="mt-1 h-9 w-full rounded-lg border border-ink/12 bg-white px-2.5 text-[0.8125rem] font-normal normal-case tracking-normal text-ink outline-none focus:border-moss/40"
              />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-ink/[0.07] bg-white p-5">
          <p className="text-[0.8125rem] font-semibold text-ink">
            Before you send
          </p>
          <ul className="mt-2.5 space-y-2 text-[0.75rem] leading-relaxed text-ink/50">
            <li>Pin the exact spot so responders can find the animal.</li>
            <li>Add a landmark if the area has no clear address.</li>
            <li>Reports are verified by the City Vet before dispatch.</li>
          </ul>
        </section>

        <div className="rounded-2xl border border-ink/[0.07] bg-white p-5">
          {error && (
            <p className="mb-3 rounded-lg bg-[#B4462F]/10 px-3 py-2 text-[0.75rem] leading-relaxed text-[#B4462F]">
              {error}
            </p>
          )}
          <Button
            type="submit"
            size="md"
            className="w-full"
            disabled={!canSubmit}
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
            ) : (
              <PawPrint className="h-3.5 w-3.5" strokeWidth={2} />
            )}
            {submitting ? "Sending…" : "Send report"}
          </Button>
          <p className="mt-2 text-center text-[0.75rem] text-ink/40">
            {uploading
              ? "Uploading files…"
              : "The City Vet reviews every report."}
          </p>
        </div>

        <button
          type="button"
          onClick={locate}
          className="mx-auto flex items-center gap-1.5 text-[0.75rem] font-medium text-clay transition-colors hover:text-moss"
        >
          <RotateCw className="h-3 w-3" strokeWidth={2} />
          Refresh location
        </button>
      </aside>
    </form>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[0.75rem] font-medium text-ink/70">{label}</p>
      {hint && (
        <p className="mb-2 text-[0.75rem] leading-relaxed text-ink/45">
          {hint}
        </p>
      )}
      {children}
    </div>
  );
}
