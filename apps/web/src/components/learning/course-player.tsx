"use client";

import {
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  PlayCircle,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

import type { LearnerModuleDetailDto } from "@/components/admin/learning/learning-types";

interface CoursePlayerProps {
  module: LearnerModuleDetailDto;
  signedIn: boolean;
}

export function CoursePlayer({ module, signedIn }: CoursePlayerProps) {
  const toast = useToast();
  const [activeId, setActiveId] = useState(module.lessons[0]?.id ?? 0);
  const [completed, setCompleted] = useState<Set<number>>(
    () => new Set(module.progress?.completedLessonIds ?? []),
  );

  const activeIndex = Math.max(
    0,
    module.lessons.findIndex((lesson) => lesson.id === activeId),
  );
  const activeLesson = module.lessons[activeIndex] ?? module.lessons[0];
  const nextLesson = module.lessons[activeIndex + 1];

  const percent = useMemo(
    () =>
      module.lessons.length > 0
        ? Math.round((completed.size / module.lessons.length) * 100)
        : 0,
    [completed, module.lessons.length],
  );

  function markComplete(lessonId: number) {
    if (!signedIn) return;
    setCompleted((current) => new Set(current).add(lessonId));

    void (async () => {
      try {
        const response = await fetch(
          `/api/learning/modules/${module.id}/lessons/${lessonId}/complete`,
          { method: "POST" },
        );
        if (!response.ok) throw new Error();
        toast.success("Lesson complete", {
          description: "Your progress has been saved.",
        });
      } catch {
        setCompleted((current) => {
          const next = new Set(current);
          next.delete(lessonId);
          return next;
        });
        toast.error("Couldn't save your progress", {
          description: "Sign in again and retry this lesson.",
        });
      }
    })();
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[18rem_minmax(0,1fr)]">
      <aside className="xl:sticky xl:top-4 xl:self-start">
        <div className="overflow-hidden rounded-2xl border border-ink/[0.07] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
          <div className="border-b border-ink/[0.06] px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-ink/40">
                Course content
              </p>
              <span className="text-[0.75rem] font-semibold tabular-nums text-moss">
                {percent}%
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#165B37] to-[#2E9A63] transition-[width] duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="mt-2 text-[0.75rem] text-ink/40">
              {completed.size} of {module.lessons.length} lessons completed
            </p>
          </div>

          <ol className="space-y-0.5 p-2">
            {module.lessons.map((lesson, index) => {
              const isActive = lesson.id === activeLesson?.id;
              const isDone = completed.has(lesson.id);
              return (
                <li key={lesson.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(lesson.id)}
                    className={`flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                      isActive
                        ? "bg-moss/[0.08] ring-1 ring-inset ring-moss/15"
                        : "hover:bg-ink/[0.03]"
                    }`}
                  >
                    <span
                      className={`mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full text-[0.75rem] font-semibold tabular-nums ${
                        isDone
                          ? "bg-moss/10 text-moss"
                          : isActive
                            ? "bg-moss text-paper"
                            : "bg-ink/[0.05] text-ink/45"
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-[0.75rem] leading-[1.4] ${
                          isActive
                            ? "font-semibold text-ink"
                            : "font-medium text-ink/70"
                        }`}
                      >
                        {lesson.title}
                      </span>
                      <span className="mt-0.5 block text-[0.75rem] text-ink/35">
                        {lesson.durationMinutes
                          ? `${lesson.durationMinutes} min`
                          : "Self-paced"}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {signedIn && completed.size >= module.lessons.length && (
            <div className="m-2 mt-0 flex items-center gap-2 rounded-xl bg-moss/[0.07] px-3 py-2.5 text-[0.75rem] font-semibold text-moss">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
              Course completed
            </div>
          )}
        </div>
      </aside>

      <section className="min-w-0">
        {activeLesson ? (
          <article className="overflow-hidden rounded-2xl border border-ink/[0.07] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
            <div className="border-b border-ink/[0.06] px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral" surface="light">
                  Lesson {activeIndex + 1} of {module.lessons.length}
                </Badge>
                {completed.has(activeLesson.id) && (
                  <Badge tone="success" surface="light">
                    Completed
                  </Badge>
                )}
                <span className="ml-auto text-[0.75rem] text-ink/40">
                  {activeLesson.durationMinutes
                    ? `${activeLesson.durationMinutes} minute read`
                    : "Self-paced"}
                </span>
              </div>

              <h2 className="mt-2.5 font-display text-[clamp(1.4rem,3.2vw,1.85rem)] leading-[1.1] tracking-[-0.02em] text-ink">
                {activeLesson.title}
              </h2>
            </div>

            <div className="px-5 py-5 sm:px-6">
              {activeLesson.mediaUrl && (
                <div className="mb-5">
                  {activeLesson.contentType === "video" ? (
                    <video
                      controls
                      src={activeLesson.mediaUrl}
                      className="w-full rounded-xl border border-ink/[0.08]"
                    >
                      <track kind="captions" />
                    </video>
                  ) : activeLesson.contentType === "pdf" ? (
                    <a
                      href={activeLesson.mediaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-3 rounded-xl border border-ink/[0.08] bg-[#faf9f6] px-4 py-3.5 transition-colors hover:border-moss/30 hover:bg-moss/[0.04]"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-clay/10 text-clay">
                        <FileText className="h-4 w-4" strokeWidth={1.9} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[0.8125rem] font-semibold text-ink">
                          Lesson handout
                        </span>
                        <span className="block text-[0.75rem] text-ink/45">
                          Open the PDF in a new tab
                        </span>
                      </span>
                      <ArrowRight
                        className="ml-auto h-4 w-4 shrink-0 text-ink/30"
                        strokeWidth={1.9}
                      />
                    </a>
                  ) : (
                    <a
                      href={activeLesson.mediaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block overflow-hidden rounded-xl border border-ink/[0.08]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activeLesson.mediaUrl}
                        alt={activeLesson.title}
                        className="max-h-80 w-full object-cover"
                      />
                    </a>
                  )}
                </div>
              )}

              <div className="max-w-[68ch] whitespace-pre-line text-[0.9375rem] leading-[1.8] text-ink/70">
                {activeLesson.contentBody ||
                  "This lesson has no written notes yet."}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/[0.06] bg-[#faf9f6] px-5 py-3.5 sm:px-6">
              <Link
                href="/learn"
                className="text-[0.75rem] font-medium text-ink/45 transition-colors hover:text-ink"
              >
                Back to courses
              </Link>

              <div className="flex items-center gap-2">
                {nextLesson && completed.has(activeLesson.id) && (
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => setActiveId(nextLesson.id)}
                  >
                    Next lesson
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.1} />
                  </Button>
                )}
                {signedIn ? (
                  <Button
                    variant={
                      completed.has(activeLesson.id) ? "secondary" : "primary"
                    }
                    size="md"
                    disabled={completed.has(activeLesson.id)}
                    onClick={() => markComplete(activeLesson.id)}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                    {completed.has(activeLesson.id)
                      ? "Completed"
                      : "Mark as complete"}
                  </Button>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-[0.75rem] font-medium text-paper transition-colors hover:bg-moss"
                  >
                    <PlayCircle className="h-3.5 w-3.5" strokeWidth={2} />
                    Sign in to track progress
                  </Link>
                )}
              </div>
            </div>
          </article>
        ) : null}
      </section>
    </div>
  );
}
