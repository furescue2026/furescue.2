import { useCallback, useEffect, useState } from "react";

import { learningDataSource } from "@/data";
import type { LearningDataSource } from "@/data";
import type { LearningModule } from "@/domain/learning";
import { useLiveRefresh } from "@/hooks/use-live-refresh";

interface ModuleDetailOptions {
  data?: LearningDataSource;
}

function messageFor(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

/**
 * Presentation state for one published course, its full lesson content, and
 * the resident's saved completion progress.
 */
export function useModuleDetailViewModel(
  id: number,
  { data = learningDataSource }: ModuleDetailOptions = {},
) {
  const [module, setModule] = useState<LearningModule | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [savingProgress, setSavingProgress] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progressError, setProgressError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const record = await data.loadModule(id);
    setModule(record);
    setCompletedIds(new Set(record.progress?.completedLessonIds ?? []));
    setError(null);
  }, [data, id]);

  useEffect(() => {
    let active = true;

    load()
      .catch((cause) => {
        if (active) {
          setModule(null);
          setError(messageFor(cause, "We couldn't load this course."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [load]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      await load();
    } catch (cause) {
      setModule(null);
      setError(messageFor(cause, "We couldn't load this course."));
    } finally {
      setLoading(false);
    }
  }, [load]);

  const { refreshing, refresh } = useLiveRefresh(load, {
    onError: (cause) =>
      setError(messageFor(cause, "We couldn't load this course.")),
  });

  const markLessonComplete = useCallback(
    async (lessonId: number) => {
      if (completedIds.has(lessonId)) return;

      setProgressError(null);
      setSavingProgress(true);
      setCompletedIds((current) => new Set(current).add(lessonId));

      try {
        await data.completeLesson(id, lessonId);
      } catch (cause) {
        setCompletedIds((current) => {
          const next = new Set(current);
          next.delete(lessonId);
          return next;
        });
        setProgressError(
          messageFor(cause, "Couldn't save your progress. Please try again."),
        );
      } finally {
        setSavingProgress(false);
      }
    },
    [completedIds, data, id],
  );

  const markModuleComplete = useCallback(async () => {
    const lessons = module?.lessons ?? [];
    const pending = lessons
      .filter((lesson) => !completedIds.has(lesson.id))
      .map((lesson) => lesson.id);
    if (pending.length === 0) return;

    setProgressError(null);
    setSavingProgress(true);
    setCompletedIds((current) => {
      const next = new Set(current);
      pending.forEach((lessonId) => next.add(lessonId));
      return next;
    });

    const results = await Promise.allSettled(
      pending.map((lessonId) => data.completeLesson(id, lessonId)),
    );
    const failed = pending.filter((_, index) => results[index].status === "rejected");

    if (failed.length > 0) {
      setCompletedIds((current) => {
        const next = new Set(current);
        failed.forEach((lessonId) => next.delete(lessonId));
        return next;
      });
      setProgressError("Couldn't save your progress. Please try again.");
    }
    setSavingProgress(false);
  }, [completedIds, data, id, module]);

  const moduleCompleted =
    (module?.lessons.length ?? 0) > 0 &&
    completedIds.size >= (module?.lessons.length ?? 0);

  return {
    module,
    completedIds,
    moduleCompleted,
    savingProgress,
    progressError,
    markLessonComplete,
    markModuleComplete,
    loading,
    refreshing,
    refresh,
    error,
    reload,
  };
}
