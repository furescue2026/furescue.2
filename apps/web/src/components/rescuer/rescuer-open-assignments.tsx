"use client";

import { MapPin, Navigation, Siren } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { ConfirmDialog, type ConfirmTone } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import type { RescuerAssignmentRow, RescuerFieldAction } from "@furescue/core";

type AssignmentStatus = RescuerAssignmentRow["status"];

interface ActionRequest {
  assignmentId: string;
  previousStatus: AssignmentStatus;
  action: RescuerFieldAction;
  next: AssignmentStatus;
  title: string;
  description: string;
  tone: ConfirmTone;
  buttonClass: string;
  successTitle: string;
}

const STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: "Pending offer", tone: "pending" },
  accepted: { label: "Accepted", tone: "info" },
  en_route: { label: "En route", tone: "progress" },
  on_site: { label: "On site", tone: "progress" },
};

const PRIMARY_ACTION: Partial<
  Record<
    AssignmentStatus,
    {
      action: RescuerFieldAction;
      label: string;
      next: AssignmentStatus;
      description: string;
      tone: ConfirmTone;
      buttonClass: string;
      successTitle: string;
    }
  >
> = {
  pending: {
    action: "accept",
    label: "Accept",
    next: "accepted",
    description:
      "This marks the offer accepted and tells the reporter that help is on the way.",
    tone: "success",
    buttonClass: "bg-[#1f7a4d] text-white hover:bg-[#16603b]",
    successTitle: "Offer accepted",
  },
  accepted: {
    action: "start_en_route",
    label: "Start en route",
    next: "en_route",
    description: "Let the reporter know you are heading to the location.",
    tone: "default",
    buttonClass: "bg-[#c4791b] text-white hover:bg-[#a8650f]",
    successTitle: "On the way",
  },
  en_route: {
    action: "mark_on_site",
    label: "Mark on site",
    next: "on_site",
    description: "Confirm you have arrived at the location.",
    tone: "default",
    buttonClass: "bg-[#3b7ea1] text-white hover:bg-[#316888]",
    successTitle: "Marked on site",
  },
  on_site: {
    action: "complete",
    label: "Complete",
    next: "completed",
    description: "Mark this rescue complete and record the outcome.",
    tone: "success",
    buttonClass: "bg-[#1f7a4d] text-white hover:bg-[#16603b]",
    successTitle: "Rescue completed",
  },
};

const dateTime = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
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

export function RescuerOpenAssignments({
  assignments,
}: {
  assignments: RescuerAssignmentRow[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [overrides, setOverrides] = useState<Record<string, AssignmentStatus>>(
    {},
  );
  const [pending, setPending] = useState<ActionRequest | null>(null);

  useEffect(() => {
    setOverrides({});
  }, [assignments]);

  function confirmAction() {
    if (!pending) return;

    const { assignmentId, previousStatus, action, next, title, successTitle } =
      pending;

    setPending(null);
    setOverrides((previous) => ({ ...previous, [assignmentId]: next }));

    const handle = toast.loading(`${title}…`, {
      description: "Updating the assignment status.",
    });

    void (async () => {
      try {
        const response = await fetch(`/api/rescues/${assignmentId}/${action}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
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
        setOverrides((previous) => ({
          ...previous,
          [assignmentId]: previousStatus,
        }));
        handle.error("Couldn't update the assignment", {
          description:
            actionError instanceof Error
              ? actionError.message
              : "Check your connection and try again.",
        });
      }
    })();
  }

  return (
    <>
      <ul className="divide-y divide-ink/[0.06] px-4">
        {assignments.map((assignment) => {
          const status = overrides[assignment.id] ?? assignment.status;
          const meta = STATUS_META[status] ?? {
            label: humanize(status),
            tone: "neutral" as BadgeTone,
          };
          const primary = PRIMARY_ACTION[status];

          return (
            <li key={assignment.id} className="py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge surface="light" tone={meta.tone}>
                    {meta.label}
                  </Badge>
                  <span className="text-[0.75rem] font-medium text-ink/45">
                    {assignment.reportCode}
                  </span>
                </div>
                <span className="text-[0.75rem] text-ink/40">
                  {dateTime.format(new Date(assignment.assignedAt))}
                </span>
              </div>

              <p className="mt-1.5 line-clamp-1 text-[0.875rem] leading-snug text-ink">
                {assignment.description}
              </p>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-ink/45">
                <span className="inline-flex items-center gap-1.5">
                  <Siren className="h-3 w-3 text-clay" strokeWidth={2} />
                  {speciesLabel(assignment.species)} ·{" "}
                  {humanize(assignment.reportType)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3 w-3 text-clay" strokeWidth={2} />
                  {assignment.landmark ??
                    assignment.barangay ??
                    "Location shared"}
                </span>
                {primary ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPending({
                        assignmentId: assignment.id,
                        previousStatus: status,
                        action: primary.action,
                        next: primary.next,
                        title: primary.label,
                        description: primary.description,
                        tone: primary.tone,
                        buttonClass: primary.buttonClass,
                        successTitle: primary.successTitle,
                      })
                    }
                    className={`ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[0.75rem] font-semibold transition-colors ${primary.buttonClass}`}
                  >
                    <Navigation className="h-3 w-3" strokeWidth={2.2} />
                    {primary.label}
                  </button>
                ) : (
                  <span className="ml-auto inline-flex items-center gap-1 font-medium text-clay">
                    <Navigation className="h-3 w-3" strokeWidth={2} />
                    {humanize(status)}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={pending?.title ?? ""}
        description={pending?.description}
        tone={pending?.tone ?? "default"}
        confirmLabel={pending?.title ?? "Confirm"}
        confirmClassName={pending?.buttonClass}
        overlayClassName="z-[110]"
        onConfirm={confirmAction}
      />
    </>
  );
}
