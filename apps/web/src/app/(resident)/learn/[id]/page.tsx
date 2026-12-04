import type { Metadata } from "next";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock3,
  Layers,
} from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { learningService } from "@furescue/core";

import { ChatDockProvider } from "@/components/messages/chat-dock";
import { Badge } from "@/components/ui/badge";
import { CoursePlayer } from "@/components/learning/course-player";
import { readSession } from "@/lib/auth/session";
import { getResidentOverview } from "@/lib/resident/overview";
import {
  CATEGORY_META,
  formatMinutes,
} from "@/components/admin/learning/learning-types";

interface LearnCoursePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: LearnCoursePageProps): Promise<Metadata> {
  const { id } = await params;
  const moduleId = Number(id);
  if (!Number.isInteger(moduleId)) return { title: "Course — FuRescue" };

  try {
    const course = await learningService.getPublishedModule(moduleId);
    return {
      title: `${course.title} — FuRescue Learn`,
      description: course.description ?? undefined,
    };
  } catch {
    return { title: "Course — FuRescue Learn" };
  }
}

export default async function LearnCoursePage({ params }: LearnCoursePageProps) {
  const { id } = await params;
  const moduleId = Number(id);
  if (!Number.isInteger(moduleId)) notFound();

  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/admin");

  const overview = await getResidentOverview(session.sub).catch(() => null);
  if (!overview) redirect("/login");

  const { user } = overview;

  const course = await learningService
    .getPublishedModule(moduleId, user.id)
    .catch(() => null);
  if (!course) notFound();

  const meta = CATEGORY_META[course.category];
  const completed = course.progress?.completedLessonIds.length ?? 0;
  const percent =
    course.lessonCount > 0
      ? Math.round((completed / course.lessonCount) * 100)
      : 0;

  return (
    <ChatDockProvider currentUserId={user.id}>
      <div className="lg:pl-[268px]">
        <div className="w-full px-4 pb-24 pt-5 sm:px-6 lg:pr-10 lg:pt-8">
          <main className="w-full">
              <Link
                href="/learn"
                className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-ink/50 transition-colors hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.9} />
                All courses
              </Link>

              <header className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-center lg:gap-8">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-ink/[0.08] bg-moss/[0.06] shadow-[0_20px_44px_-34px_rgba(11,46,28,0.55)]">
                  {course.coverImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={course.coverImageUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="grid h-full w-full place-items-center bg-gradient-to-br from-[#0B2E1C] to-[#165B37] text-[#7CC79A]/50">
                      <BookOpen className="h-10 w-10" strokeWidth={1.4} />
                    </span>
                  )}

                  <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
                    <Badge tone={meta.tone} surface="light">
                      {meta.label}
                    </Badge>
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.16em] text-clay">
                    <span aria-hidden="true" className="h-px w-7 bg-clay/50" />
                    FuRescue course
                  </p>

                  <h1 className="mt-3 font-display text-[clamp(1.9rem,3.8vw,2.75rem)] leading-[1.03] tracking-[-0.035em] text-ink">
                    {course.title}
                  </h1>

                  {course.description && (
                    <p className="mt-3 max-w-[68ch] text-[0.9375rem] leading-[1.7] text-ink/55">
                      {course.description}
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.75rem] text-ink/50">
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-clay" strokeWidth={1.9} />
                      {course.lessonCount}{" "}
                      {course.lessonCount === 1 ? "lesson" : "lessons"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 className="h-3.5 w-3.5 text-clay" strokeWidth={1.9} />
                      {formatMinutes(course.totalMinutes)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${
                          course.progress?.completed ? "text-moss" : "text-clay"
                        }`}
                        strokeWidth={2}
                      />
                      {completed} of {course.lessonCount} completed
                    </span>
                  </div>

                  <div className="mt-5 max-w-[420px]">
                    <div className="flex items-center justify-between text-[0.75rem] font-medium text-ink/45">
                      <span>Your progress</span>
                      <span className="tabular-nums">{percent}%</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#165B37] to-[#2E9A63] transition-[width] duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                </div>
              </header>

              <div className="mt-9 border-t border-ink/[0.08] pt-6">
                <div className="mb-4 flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-[1.35rem] leading-none tracking-[-0.02em] text-ink">
                    Course content
                  </h2>
                  <span className="text-[0.75rem] text-ink/40">
                    {course.lessonCount}{" "}
                    {course.lessonCount === 1 ? "lesson" : "lessons"}
                  </span>
                </div>

                <CoursePlayer module={course} signedIn={Boolean(user.id)} />
              </div>
            </main>
          </div>
        </div>
    </ChatDockProvider>
  );
}
