"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

interface OverlayCardProps {
  onClose: () => void;
  /** id of the heading element that labels the dialog. */
  labelledBy: string;
  eyebrow?: string;
  title: ReactNode;
  /** Overrides the default monospace title styling. */
  titleClassName?: string;
  /** Badges or metadata shown beside the title. */
  meta?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  panelClassName?: string;
  closeLabel?: string;
  /** Hide the header close button (dismiss via backdrop or Escape). Defaults to true. */
  showClose?: boolean;
  /** Centered dialog (default) or a panel that slides in from the right. */
  variant?: "dialog" | "drawer";
  /** Fill the viewport with a 16px gutter instead of a centered max-width dialog. */
  fullScreen?: boolean;
}

/**
 * Accessible overlay/dialog card: handles Escape, backdrop dismissal, body
 * scroll locking, and focus, while pages supply their own header and body.
 */
export function OverlayCard({
  onClose,
  labelledBy,
  eyebrow,
  title,
  titleClassName = "font-mono text-[0.9375rem] font-semibold tracking-wide text-ink",
  meta,
  children,
  footer,
  panelClassName = "",
  closeLabel = "Close",
  showClose = true,
  variant = "dialog",
  fullScreen = false,
}: OverlayCardProps) {
  const isDrawer = variant === "drawer";
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Focus and scroll lock belong to opening the dialog, not to every parent
  // re-render. Re-running on a new `onClose` identity steals focus from inputs.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div
      className={`dialog-overlay fixed inset-0 z-50 flex overflow-y-auto overscroll-contain bg-[#062013]/60 backdrop-blur-sm ${
        isDrawer
          ? "items-stretch justify-end p-0"
          : fullScreen
            ? "items-stretch justify-center p-4"
            : "items-end justify-center p-0 sm:items-center sm:p-6"
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`group flex min-w-0 flex-col overflow-hidden bg-white shadow-[0_32px_80px_-32px_rgba(6,32,20,0.6)] ${
          isDrawer
            ? "drawer-panel h-dvh max-h-dvh w-full border-l border-ink/[0.08] sm:max-w-[560px] sm:rounded-l-2xl"
            : fullScreen
              ? "dialog-panel h-full max-h-full w-full max-w-none rounded-2xl"
              : "dialog-panel max-h-[100dvh] w-full max-w-5xl rounded-t-2xl sm:max-h-[92vh] sm:rounded-2xl"
        } ${panelClassName}`}
      >
        <div className="flex min-w-0 items-start justify-between gap-3 border-b border-ink/[0.07] px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-clay">
                {eyebrow}
              </p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <h2
                id={labelledBy}
                className={titleClassName}
              >
                {title}
              </h2>
              {meta}
            </div>
          </div>
          {showClose && (
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-ink/[0.08] text-ink/45 transition-colors hover:border-ink/20 hover:bg-ink/[0.03] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/40"
            >
              <X className="h-4 w-4" strokeWidth={1.9} />
            </button>
          )}
        </div>

        <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col">
          {children}
        </div>

        {footer && (
          <div className="flex flex-col-reverse items-stretch gap-2 border-t border-ink/[0.07] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-end sm:px-5 sm:py-3.5 sm:pb-3.5 [&>a]:w-full [&>button]:w-full [&>div]:w-full sm:[&>a]:w-auto sm:[&>button]:w-auto sm:[&>div]:w-auto">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
