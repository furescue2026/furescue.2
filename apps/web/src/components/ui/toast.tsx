"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Spinner } from "@/components/ui/spinner";

type ToastTone = "success" | "error" | "info" | "loading";

export interface ToastOptions {
  description?: string;
}

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

export interface ToastHandle {
  success: (title: string, options?: ToastOptions) => void;
  error: (title: string, options?: ToastOptions) => void;
  dismiss: () => void;
}

interface ToastApi {
  success: (title: string, options?: ToastOptions) => void;
  error: (title: string, options?: ToastOptions) => void;
  info: (title: string, options?: ToastOptions) => void;
  /** Shows a sticky loading toast; resolve it with success/error or dismiss. */
  loading: (title: string, options?: ToastOptions) => ToastHandle;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONES: Record<
  ToastTone,
  { icon: typeof CheckCircle2; iconWrap: string; bar: string }
> = {
  success: {
    icon: CheckCircle2,
    iconWrap: "bg-moss/10 text-moss",
    bar: "bg-moss",
  },
  error: {
    icon: AlertCircle,
    iconWrap: "bg-[#b42318]/10 text-[#b42318]",
    bar: "bg-[#b42318]",
  },
  info: {
    icon: Info,
    iconWrap: "bg-[#1f7a4d]/10 text-[#16603b]",
    bar: "bg-[#1f7a4d]",
  },
  loading: {
    icon: Info,
    iconWrap: "bg-ink/[0.04] text-ink/45",
    bar: "bg-ink/25",
  },
};

/**
 * Lightweight, non-blocking feedback for background actions. Actions close
 * their overlay instantly and report success or failure through a toast.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, title: string, options?: ToastOptions, duration = 6_000) => {
      nextId.current += 1;
      const id = nextId.current;
      setItems((current) => [
        ...current.slice(-3),
        { id, tone, title, description: options?.description },
      ]);
      if (duration > 0) window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  const replace = useCallback(
    (id: number, tone: ToastTone, title: string, options?: ToastOptions) => {
      setItems((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, tone, title, description: options?.description }
            : item,
        ),
      );
      window.setTimeout(() => dismiss(id), 6_000);
    },
    [dismiss],
  );

  const loading = useCallback(
    (title: string, options?: ToastOptions): ToastHandle => {
      push("loading", title, options, 0);
      const id = nextId.current;
      return {
        success: (nextTitle, nextOptions) => replace(id, "success", nextTitle, nextOptions),
        error: (nextTitle, nextOptions) => replace(id, "error", nextTitle, nextOptions),
        dismiss: () => dismiss(id),
      };
    },
    [dismiss, push, replace],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, options) => push("success", title, options),
      error: (title, options) => push("error", title, options),
      info: (title, options) => push("info", title, options),
      loading,
    }),
    [push, loading],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[120] flex flex-col items-center gap-2 p-4 sm:items-end"
      >
        {items.map((item) => {
          const tone = TONES[item.tone];
          const Icon = tone.icon;
          return (
            <div
              key={item.id}
              role={item.tone === "error" ? "alert" : "status"}
              className="toast-in pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-xl border border-ink/[0.08] bg-white py-3 pl-3.5 pr-2.5 shadow-[0_18px_44px_-20px_rgba(6,32,20,0.45)]"
            >
              <span
                aria-hidden="true"
                className={`absolute inset-y-0 left-0 w-[3px] ${tone.bar}`}
              />
              <span
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${tone.iconWrap}`}
              >
                {item.tone === "loading" ? (
                  <Spinner size="md" label={item.title} />
                ) : (
                  <Icon className="h-4 w-4" strokeWidth={2} />
                )}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[0.8125rem] font-semibold leading-tight text-ink">
                  {item.title}
                </p>
                {item.description && (
                  <p className="mt-1 text-[0.75rem] leading-[1.5] text-ink/55">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-ink/35 transition-colors hover:bg-ink/[0.05] hover:text-ink"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside a ToastProvider");
  }
  return context;
}
