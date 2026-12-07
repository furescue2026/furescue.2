"use client";

import { Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const MODEL_VIEWER_SRC = "https://unpkg.com/@google/model-viewer/dist/model-viewer.min.js";

let modelViewerLoader: Promise<void> | null = null;

/** Loads the <model-viewer> library once and reuses it across every overlay. */
function loadModelViewer(): Promise<void> {
  if (customElements.get("model-viewer")) return Promise.resolve();
  if (!modelViewerLoader) {
    modelViewerLoader = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.type = "module";
      script.src = MODEL_VIEWER_SRC;
      script.onload = () => resolve();
      script.onerror = () => {
        modelViewerLoader = null;
        script.remove();
        reject(new Error("The 3D viewer library could not be loaded."));
      };
      document.head.appendChild(script);
    });
  }
  return modelViewerLoader;
}

/**
 * In-page viewer for a Tripo `.glb` (often 40 MB, so a progress bar is shown
 * while it streams). The file is streamed through our own API route because
 * Tripo's signed CDN link blocks cross-origin reads ("Failed to fetch").
 */
export function AnimalModelViewer({
  animalId,
  title,
  onClose,
  src,
}: {
  animalId: string;
  title: string;
  onClose: () => void;
  /** Override the model endpoint (residents use the public proxy). */
  src?: string;
}) {
  const modelUrl = src ?? `/api/admin/animals/${animalId}/model3d/file`;
  const hostRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    let view: HTMLElement | null = null;

    const onProgress = (event: Event) => {
      const detail = (event as Event & { detail?: { totalProgress?: number } }).detail;
      const value = detail?.totalProgress ?? 0;
      setProgress(Math.round(Math.max(0, Math.min(1, value)) * 100));
    };
    const onLoad = () => setLoaded(true);
    const onError = () => setFailed("This model could not be displayed. Try regenerating it.");

    loadModelViewer()
      .then(() => {
        if (cancelled || !hostRef.current) return;

        view = document.createElement("model-viewer");
        view.setAttribute("src", modelUrl);
        view.setAttribute("camera-controls", "");
        view.setAttribute("auto-rotate", "");
        view.setAttribute("shadow-intensity", "1");
        view.setAttribute("exposure", "1");
        view.setAttribute("touch-action", "pan-y");
        view.setAttribute("alt", `3D model of ${title}`);
        view.style.width = "100%";
        view.style.height = "100%";
        view.style.backgroundColor = "#f4f1e8";
        view.addEventListener("progress", onProgress);
        view.addEventListener("load", onLoad);
        view.addEventListener("error", onError);
        hostRef.current.replaceChildren(view);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setFailed(error instanceof Error ? error.message : "The 3D viewer could not load.");
        }
      });

    return () => {
      cancelled = true;
      if (view) {
        view.removeEventListener("progress", onProgress);
        view.removeEventListener("load", onLoad);
        view.removeEventListener("error", onError);
        view.remove();
      }
    };
  }, [modelUrl, title]);

  if (typeof document === "undefined") return null;

  const showSpinner = !loaded && !failed;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#062013]/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`3D model of ${title}`}
        className="flex h-[min(80vh,720px)] w-[min(92vw,880px)] flex-col overflow-hidden rounded-2xl bg-paper shadow-[0_24px_80px_-24px_rgba(6,32,19,0.45)]"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 border-b border-ink/[0.08] px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{title}</p>
            <p className="text-[0.75rem] text-ink/45">
              {failed
                ? "3D model unavailable"
                : showSpinner
                  ? `Loading model… ${progress}%`
                  : "Drag to rotate · scroll to zoom"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close 3D view"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink/[0.06] text-ink/60 transition hover:bg-ink/[0.12] hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </header>

        <div className="relative min-h-0 flex-1 bg-[#f4f1e8]">
          <div ref={hostRef} className="h-full w-full" />

          {showSpinner && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#f4f1e8]">
              <Loader2 className="h-6 w-6 animate-spin text-clay" strokeWidth={1.8} />
              <div className="h-1 w-40 overflow-hidden rounded-full bg-ink/[0.08]">
                <div
                  className="h-full rounded-full bg-clay transition-[width] duration-300"
                  style={{ width: `${Math.max(4, progress)}%` }}
                />
              </div>
              <p className="text-[0.75rem] text-ink/45">
                {progress > 0 ? `${progress}% downloaded` : "Preparing viewer…"}
              </p>
            </div>
          )}

          {failed && (
            <div className="absolute inset-0 flex items-center justify-center px-6 text-center">
              <p className="text-[0.75rem] text-ink/55">{failed}</p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
