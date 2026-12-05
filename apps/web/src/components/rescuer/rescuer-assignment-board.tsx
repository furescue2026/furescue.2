"use client";

import {
  Clock3,
  Crosshair,
  MapPin,
  MessageCircle,
  Navigation,
  PawPrint,
  ShieldCheck,
  Siren,
  UserRound,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { MessageButton } from "@/components/messages/chat-dock";
import { RescuerAssignmentMap } from "@/components/rescuer/rescuer-assignment-map";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { ConfirmDialog, type ConfirmTone } from "@/components/ui/confirm-dialog";
import { SearchEmpty } from "@/components/ui/search-empty";
import { SearchInput } from "@/components/ui/search-input";
import { useToast } from "@/components/ui/toast";
import type { RescuerAssignmentRow, RescuerFieldAction } from "@furescue/core";

type AssignmentStatus = RescuerAssignmentRow["status"];

type PrimaryActionTone = "default" | "success";

const STATUS_ACTION: Partial<
  Record<
    AssignmentStatus,
    {
      action: RescuerFieldAction;
      label: string;
      next: AssignmentStatus;
      tone: PrimaryActionTone;
      description: string;
      buttonClass: string;
    }
  >
> = {
  pending: {
    action: "accept",
    label: "Accept offer",
    next: "accepted",
    tone: "success",
    description:
      "This marks the offer accepted and tells the reporter that help is on the way.",
    buttonClass: "bg-[#1f7a4d] text-white hover:bg-[#16603b]",
  },
  accepted: {
    action: "start_en_route",
    label: "Start en route",
    next: "en_route",
    tone: "default",
    description: "Let the reporter know you are heading to the location.",
    buttonClass: "bg-[#c4791b] text-white hover:bg-[#a8650f]",
  },
  en_route: {
    action: "mark_on_site",
    label: "Mark on site",
    next: "on_site",
    tone: "default",
    description: "Confirm you have arrived at the location.",
    buttonClass: "bg-[#3b7ea1] text-white hover:bg-[#316888]",
  },
  on_site: {
    action: "complete",
    label: "Complete rescue",
    next: "completed",
    tone: "success",
    description: "Mark this rescue complete and record the outcome.",
    buttonClass: "bg-[#1f7a4d] text-white hover:bg-[#16603b]",
  },
};

const SECONDARY_ACTION: Partial<
  Record<
    AssignmentStatus,
    {
      action: RescuerFieldAction;
      label: string;
      next: AssignmentStatus;
      description: string;
    }
  >
> = {
  pending: {
    action: "decline",
    label: "Decline offer",
    next: "declined",
    description:
      "Dispatch will be notified and can reassign this report to another rescuer.",
  },
  accepted: {
    action: "fail",
    label: "Report a problem",
    next: "failed",
    description: "Use this if you can no longer carry out the rescue.",
  },
  en_route: {
    action: "fail",
    label: "Report a problem",
    next: "failed",
    description: "Use this if you can no longer carry out the rescue.",
  },
  on_site: {
    action: "fail",
    label: "Report a problem",
    next: "failed",
    description: "Use this if the rescue cannot be completed.",
  },
};

const NOTE_ACTIONS: readonly RescuerFieldAction[] = [
  "decline",
  "complete",
  "fail",
];

const ACTION_SUCCESS: Record<RescuerFieldAction, string> = {
  accept: "Offer accepted",
  decline: "Offer declined",
  start_en_route: "On the way",
  mark_on_site: "Marked on site",
  complete: "Rescue completed",
  fail: "Problem reported",
};

interface ActionRequest {
  assignmentId: string;
  previousStatus: AssignmentStatus;
  action: RescuerFieldAction;
  next: AssignmentStatus;
  title: string;
  description: string;
  tone: ConfirmTone;
  successTitle: string;
}

interface FieldActionMeta {
  action: RescuerFieldAction;
  label: string;
  next: AssignmentStatus;
  description: string;
}

const URGENCY_TONES: Record<string, BadgeTone> = {
  low: "neutral",
  medium: "info",
  high: "warning",
  critical: "danger",
};

const ASSIGNMENT_META: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: "Pending offer", tone: "pending" },
  accepted: { label: "Accepted", tone: "info" },
  en_route: { label: "En route", tone: "progress" },
  on_site: { label: "On site", tone: "progress" },
  completed: { label: "Completed", tone: "success" },
  declined: { label: "Declined", tone: "neutral" },
  failed: { label: "Failed", tone: "danger" },
};

const NEXT_ACTION_LABEL: Record<string, string> = {
  accept: "Accept the assignment",
  decline: "Decline the assignment",
  start_en_route: "Start heading to the location",
  mark_on_site: "Mark yourself on site",
  complete: "Complete the rescue",
};

/**
 * Once a rescuer accepts, they can open a chat dock with the reporter. Closed
 * cases keep the thread available so history overlays have the same action bar
 * as the queue.
 */
const MESSAGEABLE_STATUSES: readonly AssignmentStatus[] = [
  "accepted",
  "en_route",
  "on_site",
  "completed",
  "failed",
];

function canMessageReporter(
  assignment: RescuerAssignmentRow,
  status: AssignmentStatus,
) {
  return assignment.reporterUserId != null && MESSAGEABLE_STATUSES.includes(status);
}

function reporterContact(assignment: RescuerAssignmentRow) {
  return {
    id: assignment.reporterUserId ?? "",
    name: assignment.reporter,
    photo: assignment.reporterProfilePhotoUrl,
  };
}

const dateTime = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
});

function humanize(value: string) {
  return value
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function speciesLabel(species: string) {
  if (species === "unknown") return "Animal";
  return species.charAt(0).toUpperCase() + species.slice(1);
}

function haversineKm(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
) {
  const earth = 6371;
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const dLat = toRadians(toLat - fromLat);
  const dLng = toRadians(toLng - fromLng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(fromLat)) *
      Math.cos(toRadians(toLat)) *
      Math.sin(dLng / 2) ** 2;
  return earth * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function distanceLabel(km: number) {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m away`;
  return `${km.toFixed(1)} km away`;
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div className="min-w-0">
      <dt className="text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-ink/35">
        {label}
      </dt>
      <dd className="mt-0.5 text-[0.8125rem] leading-snug text-ink/80">
        {value}
      </dd>
    </div>
  );
}

function AssignmentOverlay({
  assignment,
  onClose,
  onRequestAction,
}: {
  assignment: RescuerAssignmentRow;
  onClose: () => void;
  onRequestAction: (request: ActionRequest) => void;
}) {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationState, setLocationState] = useState<
    "locating" | "ready" | "denied" | "unsupported"
  >("locating");

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationState("unsupported");
      return;
    }

    setLocationState("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLocationState("ready");
      },
      () => setLocationState("denied"),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  }, [assignment.id]);

  const statusMeta = ASSIGNMENT_META[assignment.status] ?? {
    label: humanize(assignment.status),
    tone: "neutral" as BadgeTone,
  };

  const distance =
    coords != null
      ? haversineKm(
          coords.lat,
          coords.lng,
          assignment.latitude,
          assignment.longitude,
        )
      : null;

  const primary = STATUS_ACTION[assignment.status];
  const secondary = SECONDARY_ACTION[assignment.status];
  const messageable = canMessageReporter(assignment, assignment.status);

  function requestAction(entry: FieldActionMeta, tone: ConfirmTone): ActionRequest {
    return {
      assignmentId: assignment.id,
      previousStatus: assignment.status,
      action: entry.action,
      next: entry.next,
      title: entry.label,
      description: entry.description,
      tone,
      successTitle: ACTION_SUCCESS[entry.action],
    };
  }

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-[90] bg-ink/45 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Report ${assignment.reportCode}`}
        className="group fixed inset-x-3 top-3 z-[100] flex h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-[0_30px_80px_-20px_rgba(10,25,18,0.55)] sm:inset-4 sm:h-auto"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-ink/[0.08] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-clay/10 text-clay">
              <Siren className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[0.9375rem] font-semibold text-ink">
                {assignment.reportCode}
              </p>
              <p className="truncate text-[0.75rem] text-ink/45">
                {speciesLabel(assignment.species)} ·{" "}
                {humanize(assignment.reportType)}
                {assignment.barangay ? ` · ${assignment.barangay}` : ""}
              </p>
            </div>

            <div className="ml-1 hidden shrink-0 items-center gap-1.5 sm:flex">
              <Badge surface="light" tone={statusMeta.tone}>
                {statusMeta.label}
              </Badge>
              <Badge
                surface="light"
                tone={URGENCY_TONES[assignment.urgency] ?? "neutral"}
              >
                {humanize(assignment.urgency)}
              </Badge>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close report details"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink/45 transition-colors hover:bg-ink/[0.05] hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-1">
          <div className="scrollbar-on-hover min-h-0 overflow-y-auto border-b border-ink/[0.07] px-4 py-4 sm:px-5 lg:border-b-0 lg:border-r">
            <div className="flex items-center gap-1.5 sm:hidden">
              <Badge surface="light" tone={statusMeta.tone}>
                {statusMeta.label}
              </Badge>
              <Badge
                surface="light"
                tone={URGENCY_TONES[assignment.urgency] ?? "neutral"}
              >
                {humanize(assignment.urgency)}
              </Badge>
            </div>

            <p className="mt-3 text-[0.875rem] leading-[1.65] text-ink/75 sm:mt-0">
              {assignment.description}
            </p>

            {assignment.photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={assignment.photoUrl}
                alt={`Photo attached to report ${assignment.reportCode}`}
                loading="lazy"
                className="mt-4 max-h-56 w-full rounded-xl border border-ink/[0.08] object-cover"
              />
            )}

            <div className="mt-4 rounded-xl border border-ink/[0.08] bg-ink/[0.015] p-3.5">
              <div className="flex items-start gap-2">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-clay"
                  strokeWidth={1.9}
                />
                <div className="min-w-0">
                  <p className="text-[0.8125rem] font-medium text-ink">
                    {assignment.landmark ?? "Location shared"}
                  </p>
                  <p className="mt-0.5 text-[0.75rem] text-ink/50">
                    {assignment.barangay ?? "Mati City, Davao Oriental"}
                  </p>
                  <p className="mt-1 font-mono text-[0.6875rem] text-ink/35">
                    {assignment.latitude.toFixed(5)},{" "}
                    {assignment.longitude.toFixed(5)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2 border-t border-ink/[0.06] pt-3">
                <Crosshair
                  className="h-4 w-4 shrink-0 text-moss"
                  strokeWidth={1.9}
                />
                <p className="text-[0.75rem] text-ink/55">
                  {locationState === "locating" &&
                    "Finding your location to compute the distance…"}
                  {locationState === "ready" && distance != null && (
                    <>
                      You are about{" "}
                      <span className="font-semibold text-ink">
                        {distanceLabel(distance)}
                      </span>{" "}
                      from this report.
                    </>
                  )}
                  {locationState === "denied" &&
                    "Allow location access to see how far the report is."}
                  {locationState === "unsupported" &&
                    "Location is not available on this device."}
                </p>
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
              <Detail label="Status" value={statusMeta.label} />
              <Detail
                label="Report status"
                value={humanize(assignment.reportStatus)}
              />
              <Detail label="Urgency" value={humanize(assignment.urgency)} />
              <Detail
                label="Species"
                value={`${speciesLabel(assignment.species)} · ${humanize(assignment.reportType)}`}
              />
              <Detail label="Reporter" value={assignment.reporter} />
              <Detail
                label="Assigned by"
                value={assignment.assignedBy ?? "Dispatch team"}
              />
              <Detail
                label="Assigned at"
                value={dateTime.format(new Date(assignment.assignedAt))}
              />
              <Detail
                label="Completed at"
                value={
                  assignment.completedAt
                    ? dateTime.format(new Date(assignment.completedAt))
                    : null
                }
              />
            </dl>

            {primary && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-clay/20 bg-clay/[0.05] px-3.5 py-2.5">
                <Navigation
                  className="h-4 w-4 shrink-0 text-clay"
                  strokeWidth={2}
                />
                <p className="text-[0.75rem] text-ink/65">
                  <span className="font-semibold text-ink">Next step:</span>{" "}
                  {NEXT_ACTION_LABEL[primary.action] ?? primary.label}
                </p>
              </div>
            )}
          </div>

          <div className="relative isolate min-h-0 overflow-hidden">
            <RescuerAssignmentMap
              reportLatitude={assignment.latitude}
              reportLongitude={assignment.longitude}
              reportLabel={`${assignment.reportCode} location`}
              userLatitude={coords?.lat ?? null}
              userLongitude={coords?.lng ?? null}
            />

            <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/95 px-2.5 py-1 text-[0.6875rem] font-medium text-ink/65 shadow-sm backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-[#B4462F]" />
                Report location
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/95 px-2.5 py-1 text-[0.6875rem] font-medium text-ink/65 shadow-sm backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-moss" />
                {locationState === "ready" && distance != null
                  ? distanceLabel(distance)
                  : locationState === "locating"
                    ? "Locating you…"
                    : "Location unavailable"}
              </span>
            </div>
          </div>
        </div>

        {(primary || secondary || messageable) && (
          <div className="shrink-0 border-t border-ink/[0.08] bg-white px-4 py-3 sm:px-5">
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {messageable && (
                <MessageButton
                  contact={reporterContact(assignment)}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-moss/25 px-3.5 text-[0.8125rem] font-medium text-moss transition-colors hover:border-moss/40 hover:bg-moss/[0.06] sm:h-9 sm:w-auto"
                >
                  <MessageCircle className="h-4 w-4" strokeWidth={1.9} />
                  Message reporter
                </MessageButton>
              )}
              {secondary && (
                <button
                  type="button"
                  onClick={() => onRequestAction(requestAction(secondary, "danger"))}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-ink/12 px-3.5 text-[0.8125rem] font-medium text-ink/60 transition-colors hover:border-[#b42318]/30 hover:text-[#b42318] sm:h-9 sm:w-auto"
                >
                  {secondary.label}
                </button>
              )}
              {primary && (
                <button
                  type="button"
                  onClick={() => onRequestAction(requestAction(primary, primary.tone))}
                  className={`inline-flex h-10 items-center justify-center rounded-lg px-4 text-[0.8125rem] font-semibold transition-colors sm:h-9 sm:w-auto ${primary.buttonClass}`}
                >
                  {primary.label}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export function RescuerAssignmentBoard({
  assignments,
}: {
  assignments: RescuerAssignmentRow[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [selected, setSelected] = useState<RescuerAssignmentRow | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, AssignmentStatus>
  >({});
  const [pending, setPending] = useState<ActionRequest | null>(null);
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");

  const visibleAssignments = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return assignments;
    return assignments.filter((assignment) =>
      [
        assignment.reportCode,
        assignment.description,
        assignment.barangay ?? "",
        assignment.landmark ?? "",
        assignment.reporter,
        assignment.assignedBy ?? "",
        assignment.species,
        assignment.reportType,
        assignment.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [assignments, query]);

  function updateStatus(id: string, status: AssignmentStatus) {
    setStatusOverrides((previous) => ({ ...previous, [id]: status }));
  }

  function requestAction(request: ActionRequest) {
    setSelected(null);
    setNote("");
    setPending(request);
  }

  function confirmAction() {
    if (!pending) return;

    const { assignmentId, previousStatus, action, next, title, successTitle } =
      pending;
    const trimmed = note.trim();

    setPending(null);
    updateStatus(assignmentId, next);

    const handle = toast.loading(`${title}…`, {
      description: "Updating the assignment status.",
    });

    void (async () => {
      try {
        const response = await fetch(`/api/rescues/${assignmentId}/${action}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            trimmed ? { reason: trimmed, outcomeNotes: trimmed } : {},
          ),
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload?.ok) {
          throw new Error(
            payload?.error?.message ?? "Could not save that action",
          );
        }
        handle.success(successTitle, {
          description: "Dispatch and the reporter have been updated.",
        });
        router.refresh();
      } catch (actionError) {
        updateStatus(assignmentId, previousStatus);
        handle.error("Couldn't update the assignment", {
          description:
            actionError instanceof Error
              ? actionError.message
              : "Check your connection and try again.",
        });
      }
    })();
  }

  const selectedAssignment = selected
    ? {
        ...selected,
        status: statusOverrides[selected.id] ?? selected.status,
      }
    : null;

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <SearchInput
          value={query}
          onValueChange={setQuery}
          label="Search assignments"
          placeholder="Report, barangay, landmark, reporter"
          className="w-full sm:w-80"
        />
        {query.trim() && (
          <span className="text-[0.75rem] tabular-nums text-ink/40">
            {visibleAssignments.length} of {assignments.length}
          </span>
        )}
      </div>

      {visibleAssignments.length === 0 ? (
        <SearchEmpty
          compact
          className="mt-4 rounded-2xl border border-dashed border-ink/15 bg-white/60"
          title="No assignments match your search"
          description="Try a different report code, barangay, landmark, or reporter."
          onClear={() => setQuery("")}
        />
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleAssignments.map((assignment) => {
          const status = statusOverrides[assignment.id] ?? assignment.status;
          const statusMeta = ASSIGNMENT_META[status] ?? {
            label: humanize(status),
            tone: "neutral" as BadgeTone,
          };
          const primary = STATUS_ACTION[status];
          const secondary = SECONDARY_ACTION[status];
          const messageable = canMessageReporter(assignment, status);
          const requestFor = (
            entry: FieldActionMeta,
            tone: ConfirmTone,
          ): ActionRequest => ({
            assignmentId: assignment.id,
            previousStatus: status,
            action: entry.action,
            next: entry.next,
            title: entry.label,
            description: entry.description,
            tone,
            successTitle: ACTION_SUCCESS[entry.action],
          });

          return (
            <li key={assignment.id} className="min-w-0">
              <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-clay/25 group-hover:shadow-[0_18px_40px_-28px_rgba(16,36,26,0.45)] group-focus-within:border-clay/40 group-focus-within:ring-2 group-focus-within:ring-clay/30">
                <button
                  type="button"
                  onClick={() => setSelected(assignment)}
                  aria-label={`Open report ${assignment.reportCode}`}
                  className="flex min-w-0 flex-1 flex-col text-left outline-none"
                >
                  <div className="relative isolate h-40 w-full overflow-hidden">
                    <div className="pointer-events-none h-full w-full">
                      <RescuerAssignmentMap
                        reportLatitude={assignment.latitude}
                        reportLongitude={assignment.longitude}
                        reportLabel={`${assignment.reportCode} report location`}
                        userLatitude={null}
                        userLongitude={null}
                      />
                    </div>

                    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-end p-3">
                      <span className="rounded-full border border-white/60 bg-white/90 px-2.5 py-1 text-[0.6875rem] font-semibold tracking-wide text-ink/65 shadow-sm backdrop-blur">
                        {assignment.reportCode}
                      </span>
                    </div>

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-ink/60 via-ink/20 to-transparent px-3 pb-2.5 pt-8">
                      <span className="inline-flex max-w-full items-center gap-1.5 truncate text-[0.75rem] font-medium text-white/95">
                        <MapPin className="h-3 w-3 shrink-0" strokeWidth={2.2} />
                        <span className="truncate">
                          {assignment.landmark ??
                            assignment.barangay ??
                            "Location shared"}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 text-[0.75rem] font-medium uppercase tracking-[0.08em] text-ink/40">
                        <Siren
                          className="h-3.5 w-3.5 shrink-0 text-clay"
                          strokeWidth={1.8}
                        />
                        <span className="truncate">
                          {speciesLabel(assignment.species)} ·{" "}
                          {humanize(assignment.reportType)}
                        </span>
                      </span>
                      <Badge
                        surface="light"
                        tone={URGENCY_TONES[assignment.urgency] ?? "neutral"}
                        className="shrink-0"
                      >
                        {humanize(assignment.urgency)}
                      </Badge>
                    </div>

                    <p className="mt-2 line-clamp-3 text-[0.9375rem] leading-snug text-ink">
                      {assignment.description}
                    </p>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-ink/[0.06] pt-3 text-[0.75rem] text-ink/45">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3
                          className="h-3.5 w-3.5 text-ink/30"
                          strokeWidth={1.8}
                        />
                        {dateTime.format(new Date(assignment.assignedAt))}
                      </span>
                      <Badge surface="light" tone={statusMeta.tone}>
                        {statusMeta.label}
                      </Badge>
                    </div>

                    <p className="mt-2 inline-flex items-center gap-1.5 text-[0.6875rem] text-ink/35">
                      <UserRound className="h-3 w-3" strokeWidth={1.8} />
                      Assigned by {assignment.assignedBy ?? "dispatch team"}
                      <span className="ml-auto inline-flex items-center gap-1 text-clay/70">
                        <PawPrint className="h-3 w-3" strokeWidth={1.9} />
                        View case
                      </span>
                    </p>
                  </div>
                </button>

                {(primary || secondary || messageable) && (
                  <div className="mt-auto flex gap-2 border-t border-ink/[0.06] p-3">
                    {messageable && (
                      <MessageButton
                        contact={reporterContact(assignment)}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-moss/25 text-moss transition-colors hover:border-moss/40 hover:bg-moss/[0.06]"
                      >
                        <MessageCircle className="h-4 w-4" strokeWidth={1.9} />
                        <span className="sr-only">Message reporter</span>
                      </MessageButton>
                    )}
                    {secondary && (
                      <button
                        type="button"
                        onClick={() =>
                          requestAction(requestFor(secondary, "danger"))
                        }
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-lg border border-ink/12 px-3 text-[0.75rem] font-medium text-ink/55 transition-colors hover:border-[#b42318]/30 hover:text-[#b42318]"
                      >
                        {secondary.label}
                      </button>
                    )}
                    {primary && (
                      <button
                        type="button"
                        onClick={() =>
                          requestAction(requestFor(primary, primary.tone))
                        }
                        className={`inline-flex h-9 flex-1 items-center justify-center rounded-lg px-3 text-[0.75rem] font-semibold transition-colors ${primary.buttonClass}`}
                      >
                        {primary.label}
                      </button>
                    )}
                  </div>
                )}
              </article>
            </li>
          );
        })}
        </ul>
      )}

      {selectedAssignment && (
        <AssignmentOverlay
          assignment={selectedAssignment}
          onClose={() => setSelected(null)}
          onRequestAction={requestAction}
        />
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={pending?.title ?? ""}
        description={pending?.description}
        tone={pending?.tone ?? "default"}
        confirmLabel={pending?.title ?? "Confirm"}
        confirmClassName={
          pending && pending.tone !== "danger"
            ? STATUS_ACTION[pending.previousStatus]?.buttonClass
            : undefined
        }
        overlayClassName="z-[110]"
        onConfirm={confirmAction}
      >
        {pending && NOTE_ACTIONS.includes(pending.action) && (
          <label className="block">
            <span className="text-[0.75rem] font-medium text-ink/60">
              {pending.action === "complete"
                ? "Outcome notes (optional)"
                : "Reason (optional)"}
            </span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder="Add a short note for the dispatch team"
              className="mt-1 w-full resize-none rounded-lg border border-ink/12 bg-white px-3 py-2 text-[0.8125rem] text-ink outline-none focus:border-clay/50 focus:ring-2 focus:ring-clay/20"
            />
          </label>
        )}
      </ConfirmDialog>
    </>
  );
}
