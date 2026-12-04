import type { Metadata } from "next";
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Layers,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { learningService } from "@furescue/core";

import { ChatDockProvider } from "@/components/messages/chat-dock";
import { Badge } from "@/components/ui/badge";
import { readSession } from "@/lib/auth/session";
import { getResidentOverview } from "@/lib/resident/overview";
import {
  CATEGORY_META,
  formatMinutes,
} from "@/components/admin/learning/learning-types";

export const metadata: Metadata = {
  title: "Learn — responsible pet ownership | FuRescue",
  description:
    "Short courses on responsible pet ownership, dog and cat behavior, and basic training from FuRescue.",
};

export default async function LearnPage() {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");

  const overview = await getResidentOverview(session.sub).catch(() => null);
  if (!overview) redirect("/login");

  const { user } = overview;

  const modules = await learningService.listPublishedModules(user.id);

  const totalLessons = modules.reduce((sum, module) => sum + module.lessonCount, 0);
  const totalMinutes = modules.reduce((sum, module) => sum + module.totalMinutes, 0);
  const completedCourses = modules.filter((module) => module.progress?.completed).length;

  return (
    <ChatDockProvider currentUserId={user.id}>
      <div className="lg:pl-[268px]">
        <div className="w-full px-4 pb-24 pt-5 sm:px-6 lg:pr-10 lg:pt-8">
          <main className="w-full">
            <header className="max-w-[62ch]">
                <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
                  <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
                  Learn with FuRescue
                </p>
                <h1 className="mt-3 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] leading-[1.02] tracking-[-0.035em] text-ink">
                  Responsible care starts with understanding.
                </h1>
                <p className="mt-4 text-[0.9375rem] leading-[1.7] text-ink/55">
                  Free, short courses on responsible pet ownership, dog and cat
                  behavior, and basic training — written for adopters, fosters,
                  and anyone who wants to care for animals well.
                </p>
              </header>

              {modules.length > 0 && (
                <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-ink/[0.08] py-3 text-[0.75rem] text-ink/50">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-clay" strokeWidth={1.9} />
                    {modules.length}{" "}
                    {modules.length === 1 ? "course" : "courses"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-clay" strokeWidth={1.9} />
                    {totalLessons} {totalLessons === 1 ? "lesson" : "lessons"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-3.5 w-3.5 text-clay" strokeWidth={1.9} />
                    {formatMinutes(totalMinutes)} total
                  </span>
                  {completedCourses > 0 && (
                    <span className="ml-auto inline-flex items-center gap-1.5 font-semibold text-moss">
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                      {completedCourses} completed
                    </span>
                  )}
                </div>
              )}

              <div className="mt-8 flex items-baseline justify-between gap-4">
                <h2 className="font-display text-[1.35rem] leading-none tracking-[-0.02em] text-ink">
                  Course library
                </h2>
                {modules.length > 0 && (
                  <span className="text-[0.75rem] text-ink/40">
                    {modules.length} available
                  </span>
                )}
              </div>

              {modules.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-ink/15 bg-white/60 px-6 py-14 text-center">
                  <BookOpen
                    className="mx-auto h-6 w-6 text-ink/30"
                    strokeWidth={1.6}
                  />
                  <p className="mt-3 text-[0.875rem] font-semibold text-ink/70">
                    Courses are being prepared
                  </p>
                  <p className="mt-1 text-[0.8125rem] text-ink/50">
                    Check back soon for lessons on pet care, behavior, and
                    training.
                  </p>
                </div>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {modules.map((module) => (
                    <CourseCard key={module.id} module={module} />
                  ))}
                </div>
              )}
            </main>
          </div>
        </div>
    </ChatDockProvider>
  );
}

function CourseCard({
  module,
}: {
  module: Awaited<ReturnType<typeof learningService.listPublishedModules>>[number];
}) {
  const meta = CATEGORY_META[module.category];
  const completed = module.progress?.completedLessonIds.length ?? 0;
  const percent =
    module.lessonCount > 0
      ? Math.round((completed / module.lessonCount) * 100)
      : 0;

  return (
    <Link
      href={`/learn/${module.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-ink/15 hover:shadow-[0_20px_44px_-28px_rgba(11,46,28,0.45)]"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-ink/[0.06] bg-moss/[0.06]">
        {module.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={module.coverImageUrl}
            alt=""
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="grid h-full w-full place-items-center text-moss/40">
            <BookOpen className="h-9 w-9" strokeWidth={1.4} />
          </span>
        )}

        <div className="absolute left-3 top-3">
          <Badge tone={meta.tone} surface="light">
            {meta.label}
          </Badge>
        </div>

        {module.progress?.completed && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-[0.75rem] font-semibold text-moss shadow-sm backdrop-blur">
            <CheckCircle2 className="h-3 w-3" strokeWidth={2.2} />
            Completed
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-[1.3rem] leading-[1.15] tracking-[-0.02em] text-ink">
          {module.title}
        </h3>
        {module.description && (
          <p className="mt-1.5 line-clamp-2 text-[0.8125rem] leading-[1.55] text-ink/55">
            {module.description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.75rem] text-ink/40">
          <span className="inline-flex items-center gap-1">
            <Layers className="h-3 w-3" strokeWidth={1.9} />
            {module.lessonCount} {module.lessonCount === 1 ? "lesson" : "lessons"}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock3 className="h-3 w-3" strokeWidth={1.9} />
            {formatMinutes(module.totalMinutes)}
          </span>
        </div>

        <div className="mt-auto pt-4">
          {module.progress && (
            <>
              <div className="flex items-center justify-between text-[0.75rem] text-ink/45">
                <span>
                  {completed} of {module.lessonCount} lessons
                </span>
                <span className="tabular-nums">{percent}%</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-ink/[0.06]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#165B37] to-[#2E9A63]"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </>
          )}

          <div className="mt-3 flex items-center justify-between">
            <span className="text-[0.75rem] font-semibold text-moss">
              {module.progress?.completed
                ? "Review course"
                : module.progress
                  ? "Continue course"
                  : "Start course"}
            </span>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-ink/[0.04] text-ink/40 transition-colors group-hover:bg-moss/[0.1] group-hover:text-moss">
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
