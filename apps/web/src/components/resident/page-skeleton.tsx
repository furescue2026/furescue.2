import type { ReactNode } from "react";

type ResidentSkeletonVariant =
  | "feed"
  | "messages"
  | "chat"
  | "learning"
  | "learning-detail"
  | "report"
  | "adopt"
  | "profile"
  | "reports"
  | "applications";

function Line({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-ink/[0.06] ${className}`} />;
}

function PageHeader({ width = "w-40" }: { width?: string }) {
  return (
    <header>
      <div className="flex items-center gap-2">
        <span className="h-px w-7 bg-clay/30" />
        <Line className="h-2.5 w-24" />
      </div>
      <div className="mt-3 h-10 w-[min(26ch,70vw)] animate-pulse rounded-lg bg-ink/[0.07]" />
      <Line className="mt-3 h-3 w-[min(52ch,80vw)]" />
      <span className={`sr-only ${width}`}>Loading</span>
    </header>
  );
}

/**
 * Route-level loading shell for the resident pages. Only the page content is
 * drawn here — the sidebar and navbar live in the persistent resident layout.
 */
export function ResidentPageSkeleton({
  variant,
  label = "Loading page",
}: {
  variant: ResidentSkeletonVariant;
  label?: string;
}) {
  const isChat = variant === "chat";
  const isFeed = variant === "feed";
  const isMessages = variant === "messages";

  const innerClass = isFeed
    ? "mx-auto flex w-full max-w-[1120px] justify-center gap-5 px-3 pb-20 pt-4 sm:px-4 lg:pt-5"
    : isMessages
      ? "mx-auto flex h-[calc(100dvh-100px)] w-full max-w-[1180px] flex-col px-3 pb-6 pt-4 sm:px-4 lg:pt-5"
      : isChat
        ? "mx-auto w-full max-w-[720px] px-3 pb-6 pt-4 sm:px-4"
        : "w-full px-4 pb-24 pt-5 sm:px-6 lg:pr-10 lg:pt-8";

  return (
    <div aria-busy="true" aria-live="polite">
      {isFeed && (
        <aside className="fixed bottom-0 right-0 top-[100px] z-40 hidden w-[312px] space-y-4 overflow-y-auto px-4 pb-6 pt-2 xl:block">
          <div className="h-40 animate-pulse rounded-2xl bg-[#0B2E1C]/90" />
          <div className="h-52 animate-pulse rounded-2xl border border-ink/[0.07] bg-white" />
          <div className="h-56 animate-pulse rounded-2xl border border-ink/[0.07] bg-white" />
        </aside>
      )}

      <div
        className={
          isChat
            ? "lg:pl-[284px]"
            : isFeed || isMessages
              ? isFeed
                ? "lg:pl-[284px] xl:pr-[312px]"
                : "lg:pl-[284px]"
              : "lg:pl-[268px]"
        }
      >
        <div className={innerClass}>{renderBody(variant)}</div>
      </div>

      <span className="sr-only">{label}</span>
    </div>
  );
}

function renderBody(variant: ResidentSkeletonVariant): ReactNode {
  switch (variant) {
    case "feed":
      return (
        <main className="w-full min-w-0 max-w-[640px] space-y-3">
          <div className="h-[112px] animate-pulse rounded-2xl border border-ink/[0.07] bg-white" />
          {Array.from({ length: 3 }, (_, index) => (
            <article
              key={index}
              className="overflow-hidden rounded-2xl border border-ink/[0.07] bg-white"
            >
              <div className="flex items-center gap-3 p-4">
                <div className="h-10 w-10 animate-pulse rounded-full bg-ink/[0.06]" />
                <div className="flex-1 space-y-2">
                  <Line className="h-3 w-32" />
                  <Line className="h-2.5 w-20" />
                </div>
              </div>
              <div className="h-56 animate-pulse bg-ink/[0.05]" />
              <div className="space-y-2 p-4">
                <Line className="h-3 w-3/4" />
                <Line className="h-3 w-1/2" />
              </div>
            </article>
          ))}
        </main>
      );

    case "messages":
      return (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden rounded-2xl border border-ink/[0.07] bg-white lg:grid-cols-[320px_1fr]">
          <div className="flex min-h-0 flex-col border-b border-ink/[0.07] lg:border-b-0 lg:border-r">
            <div className="flex items-center gap-2.5 border-b border-ink/[0.07] px-4 py-3.5">
              <div className="h-9 w-9 animate-pulse rounded-full bg-ink/[0.06]" />
              <div className="space-y-2">
                <Line className="h-3 w-20" />
                <Line className="h-2 w-32" />
              </div>
            </div>
            <div className="divide-y divide-ink/[0.06]">
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="flex items-start gap-3 px-4 py-3">
                  <div className="h-10 w-10 animate-pulse rounded-full bg-ink/[0.06]" />
                  <div className="flex-1 space-y-2">
                    <Line className="h-3 w-2/3" />
                    <Line className="h-2.5 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex min-h-[420px] flex-col">
            <div className="flex items-center gap-2.5 border-b border-ink/[0.07] px-3.5 py-2.5">
              <div className="h-9 w-9 animate-pulse rounded-full bg-ink/[0.06]" />
              <div className="space-y-2">
                <Line className="h-3 w-28" />
                <Line className="h-2 w-20" />
              </div>
            </div>
            <div className="flex-1 space-y-2 bg-[#faf9f6] px-3 py-3">
              <div className="h-12 w-[58%] animate-pulse rounded-xl bg-ink/[0.06]" />
              <div className="ml-auto h-10 w-[46%] animate-pulse rounded-xl bg-ink/[0.07]" />
              <div className="h-14 w-[64%] animate-pulse rounded-xl bg-ink/[0.06]" />
              <div className="ml-auto h-11 w-[38%] animate-pulse rounded-xl bg-ink/[0.07]" />
            </div>
            <div className="border-t border-ink/[0.07] px-3 py-3">
              <div className="h-11 animate-pulse rounded-xl bg-ink/[0.05]" />
            </div>
          </div>
        </div>
      );

    case "chat":
      return (
        <div className="flex h-[calc(100dvh-8.5rem)] min-h-[520px] flex-col overflow-hidden rounded-2xl border border-ink/[0.07] bg-white">
          <div className="flex items-center gap-2.5 border-b border-ink/[0.07] px-3.5 py-2.5">
            <div className="h-9 w-9 animate-pulse rounded-full bg-ink/[0.06]" />
            <div className="space-y-2">
              <Line className="h-3 w-32" />
              <Line className="h-2 w-20" />
            </div>
          </div>
          <div className="flex-1 space-y-2 bg-[#faf9f6] px-3 py-3">
            <div className="h-12 w-[58%] animate-pulse rounded-xl bg-ink/[0.06]" />
            <div className="ml-auto h-10 w-[46%] animate-pulse rounded-xl bg-ink/[0.07]" />
            <div className="h-16 w-[64%] animate-pulse rounded-xl bg-ink/[0.06]" />
          </div>
          <div className="border-t border-ink/[0.07] px-3 py-3">
            <div className="h-11 animate-pulse rounded-xl bg-ink/[0.05]" />
          </div>
        </div>
      );

    case "learning":
      return (
        <main className="w-full">
          <header className="max-w-[62ch]">
            <div className="flex items-center gap-2">
              <span className="h-px w-7 bg-clay/30" />
              <Line className="h-2.5 w-36" />
            </div>
            <div className="mt-3 h-11 w-[min(30ch,72vw)] animate-pulse rounded-lg bg-ink/[0.07]" />
            <div className="mt-4 space-y-2">
              <Line className="h-3 w-full" />
              <Line className="h-3 w-4/5" />
            </div>
          </header>

          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 border-y border-ink/[0.08] py-3">
            {Array.from({ length: 3 }, (_, index) => (
              <Line key={index} className="h-3 w-24" />
            ))}
          </div>

          <div className="mt-8 flex items-baseline justify-between">
            <div className="h-6 w-40 animate-pulse rounded bg-ink/[0.07]" />
            <Line className="h-2.5 w-16" />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-2xl border border-ink/[0.07] bg-white"
              >
                <div className="h-36 animate-pulse bg-ink/[0.06]" />
                <div className="space-y-3 p-4">
                  <Line className="h-3 w-2/3" />
                  <Line className="h-2.5 w-1/2" />
                  <div className="h-8 animate-pulse rounded-lg bg-ink/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        </main>
      );

    case "learning-detail":
      return (
        <main className="w-full">
          <div className="h-3 w-24 animate-pulse rounded bg-ink/[0.05]" />
          <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-center lg:gap-8">
            <div className="aspect-[16/10] w-full animate-pulse rounded-2xl border border-ink/[0.08] bg-ink/[0.06]" />
            <div className="min-w-0 space-y-3">
              <Line className="h-2.5 w-28" />
              <div className="h-10 w-4/5 animate-pulse rounded-lg bg-ink/[0.07]" />
              <Line className="h-3 w-full" />
              <Line className="h-3 w-3/4" />
              <div className="flex gap-5 pt-2">
                <Line className="h-3 w-20" />
                <Line className="h-3 w-16" />
                <Line className="h-3 w-24" />
              </div>
              <div className="max-w-[420px] space-y-2 pt-1">
                <Line className="h-2.5 w-24" />
                <div className="h-1.5 animate-pulse rounded-full bg-ink/[0.07]" />
              </div>
            </div>
          </div>

          <div className="mt-9 border-t border-ink/[0.08] pt-6">
            <div className="mb-4 flex items-baseline justify-between">
              <div className="h-6 w-40 animate-pulse rounded bg-ink/[0.07]" />
              <Line className="h-2.5 w-16" />
            </div>
            <div className="grid gap-4 xl:grid-cols-[18rem_minmax(0,1fr)]">
              <div className="space-y-3 rounded-2xl border border-ink/[0.07] bg-white p-4">
                <Line className="h-3 w-32" />
                <div className="h-1.5 animate-pulse rounded-full bg-ink/[0.06]" />
                {Array.from({ length: 5 }, (_, index) => (
                  <Line key={index} className="h-8 w-full" />
                ))}
              </div>
              <div className="space-y-4 rounded-2xl border border-ink/[0.07] bg-white p-5">
                <div className="h-7 w-2/3 animate-pulse rounded bg-ink/[0.07]" />
                <Line className="h-3 w-full" />
                <Line className="h-3 w-5/6" />
                <div className="h-56 animate-pulse rounded-xl bg-ink/[0.05]" />
              </div>
            </div>
          </div>
        </main>
      );

    case "report":
      return (
        <main className="w-full">
          <PageHeader />
          <div className="mt-6 space-y-5 rounded-2xl border border-ink/[0.07] bg-white p-5 sm:p-6">
            <div className="space-y-2">
              <Line className="h-2.5 w-28" />
              <div className="h-44 animate-pulse rounded-xl bg-ink/[0.05]" />
            </div>
            <div className="space-y-2">
              <Line className="h-2.5 w-20" />
              <div className="h-10 animate-pulse rounded-lg bg-ink/[0.05]" />
            </div>
            <div className="space-y-2">
              <Line className="h-2.5 w-24" />
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: 3 }, (_, index) => (
                  <div
                    key={index}
                    className="h-14 animate-pulse rounded-xl bg-ink/[0.05]"
                  />
                ))}
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Line className="h-2.5 w-16" />
                <div className="flex gap-2">
                  <div className="h-9 w-16 animate-pulse rounded-full bg-ink/[0.05]" />
                  <div className="h-9 w-16 animate-pulse rounded-full bg-ink/[0.05]" />
                </div>
              </div>
              <div className="space-y-2">
                <Line className="h-2.5 w-24" />
                <div className="flex gap-2">
                  <div className="h-9 w-16 animate-pulse rounded-full bg-ink/[0.05]" />
                  <div className="h-9 w-16 animate-pulse rounded-full bg-ink/[0.05]" />
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Line className="h-2.5 w-28" />
              <div className="h-10 w-40 animate-pulse rounded-full bg-ink/[0.05]" />
            </div>
            <div className="space-y-2">
              <Line className="h-2.5 w-36" />
              <div className="h-28 animate-pulse rounded-xl bg-ink/[0.05]" />
            </div>
            <div className="space-y-2">
              <Line className="h-2.5 w-24" />
              <div className="h-20 w-20 animate-pulse rounded-xl bg-ink/[0.05]" />
            </div>
            <div className="flex justify-end">
              <div className="h-10 w-36 animate-pulse rounded-full bg-ink/[0.07]" />
            </div>
          </div>
        </main>
      );

    case "adopt":
      return (
        <main className="w-full">
          <PageHeader />
          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <article
                key={index}
                className="flex flex-col overflow-hidden rounded-2xl border border-ink/[0.07] bg-white"
              >
                <div className="h-44 animate-pulse border-b border-ink/[0.06] bg-ink/[0.06]" />
                <div className="flex flex-1 flex-col space-y-3 p-4">
                  <Line className="h-4 w-2/3" />
                  <Line className="h-2.5 w-1/3" />
                  <Line className="h-2.5 w-3/4" />
                  <div className="mt-auto h-9 animate-pulse rounded-full bg-ink/[0.05]" />
                </div>
              </article>
            ))}
          </div>
        </main>
      );

    case "profile":
      return (
        <main className="w-full">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-px w-7 bg-clay/30" />
                <Line className="h-2.5 w-16" />
              </div>
              <div className="mt-3 h-10 w-48 animate-pulse rounded-lg bg-ink/[0.07]" />
            </div>
            <div className="h-8 w-28 animate-pulse rounded-full border border-ink/[0.07] bg-white" />
          </header>

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:items-start">
            <div className="space-y-5">
              <div className="h-56 animate-pulse rounded-3xl bg-gradient-to-br from-[#0B2E1C] to-[#165B37]" />

              <section>
                <div className="mb-2.5 flex items-baseline justify-between">
                  <Line className="h-3 w-28" />
                  <Line className="h-2.5 w-16" />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {Array.from({ length: 3 }, (_, index) => (
                    <div
                      key={index}
                      className="h-[84px] animate-pulse rounded-2xl border border-ink/[0.07] bg-white"
                    />
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-2.5 flex items-baseline justify-between">
                  <Line className="h-3 w-28" />
                  <Line className="h-2 w-12" />
                </div>
                <div className="divide-y divide-ink/[0.06] overflow-hidden rounded-2xl border border-ink/[0.07] bg-white px-4">
                  {Array.from({ length: 4 }, (_, index) => (
                    <div key={index} className="flex items-center gap-3 py-3.5">
                      <div className="h-9 w-9 animate-pulse rounded-full bg-ink/[0.05]" />
                      <div className="flex-1 space-y-2">
                        <Line className="h-3 w-1/3" />
                        <Line className="h-2.5 w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <div className="space-y-6">
              {Array.from({ length: 2 }, (_, index) => (
                <section key={index}>
                  <div className="mb-2.5 flex items-baseline justify-between">
                    <div className="h-5 w-32 animate-pulse rounded bg-ink/[0.07]" />
                    <Line className="h-2.5 w-12" />
                  </div>
                  <div className="divide-y divide-ink/[0.06] overflow-hidden rounded-2xl border border-ink/[0.07] bg-white px-4">
                    {Array.from({ length: 3 }, (_, row) => (
                      <div
                        key={row}
                        className="flex items-center justify-between gap-3 py-3.5"
                      >
                        <div className="flex-1 space-y-2">
                          <Line className="h-3 w-2/5" />
                          <Line className="h-2.5 w-1/3" />
                        </div>
                        <div className="h-5 w-16 animate-pulse rounded-full bg-ink/[0.06]" />
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </main>
      );

    case "applications":
      return (
        <main className="w-full">
          <PageHeader />
          <div className="mt-6 space-y-5">
            <div className="rounded-3xl bg-gradient-to-br from-[#0B2E1C] via-[#124a2c] to-[#165B37] p-5 sm:p-6">
              <div className="h-2.5 w-32 animate-pulse rounded bg-white/15" />
              <div className="mt-3 h-9 w-44 animate-pulse rounded bg-white/20" />
              <div className="mt-2 h-3 w-[min(46ch,80%)] animate-pulse rounded bg-white/10" />
              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                  <div
                    key={index}
                    className="h-[68px] animate-pulse rounded-2xl bg-white/[0.07] ring-1 ring-inset ring-white/10"
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 5 }, (_, index) => (
                <div
                  key={index}
                  className="h-8 w-24 animate-pulse rounded-full border border-ink/10 bg-white"
                />
              ))}
            </div>
            <div className="space-y-3">
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3.5 rounded-2xl border border-ink/[0.07] bg-white p-4"
                >
                  <div className="h-14 w-14 shrink-0 animate-pulse rounded-xl bg-ink/[0.06]" />
                  <div className="flex-1 space-y-2.5">
                    <Line className="h-3 w-2/5" />
                    <Line className="h-2.5 w-1/3" />
                    <Line className="h-2.5 w-3/5" />
                  </div>
                  <div className="h-6 w-20 animate-pulse rounded-full bg-ink/[0.06]" />
                </div>
              ))}
            </div>
          </div>
        </main>
      );

    case "reports":
    default:
      return (
        <main className="w-full">
          <PageHeader />
          <div className="mt-6 space-y-5">
            <div className="rounded-3xl bg-gradient-to-br from-[#0B2E1C] via-[#124a2c] to-[#165B37] p-5 sm:p-6">
              <div className="h-2.5 w-28 animate-pulse rounded bg-white/15" />
              <div className="mt-3 h-9 w-40 animate-pulse rounded bg-white/20" />
              <div className="mt-2 h-3 w-[min(46ch,80%)] animate-pulse rounded bg-white/10" />
              <div className="mt-5 grid grid-cols-3 gap-2.5">
                {Array.from({ length: 3 }, (_, index) => (
                  <div
                    key={index}
                    className="h-[68px] animate-pulse rounded-2xl bg-white/[0.07] ring-1 ring-inset ring-white/10"
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 4 }, (_, index) => (
                <div
                  key={index}
                  className="h-8 w-24 animate-pulse rounded-full border border-ink/10 bg-white"
                />
              ))}
            </div>
            <div className="space-y-3">
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3.5 rounded-2xl border border-ink/[0.07] bg-white p-4"
                >
                  <div className="h-14 w-14 shrink-0 animate-pulse rounded-xl bg-ink/[0.06]" />
                  <div className="flex-1 space-y-2.5">
                    <Line className="h-3 w-2/5" />
                    <Line className="h-2.5 w-1/3" />
                    <Line className="h-2.5 w-3/5" />
                  </div>
                  <div className="h-6 w-20 animate-pulse rounded-full bg-ink/[0.06]" />
                </div>
              ))}
            </div>
          </div>
        </main>
      );
  }
}
