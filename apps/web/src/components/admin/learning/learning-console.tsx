"use client";

import {
  BookOpen,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Pagination } from "@/components/ui/pagination";
import { OverlayCard } from "@/components/ui/overlay-card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SearchEmpty } from "@/components/ui/search-empty";
import { SearchInput } from "@/components/ui/search-input";
import { StatCard } from "@/components/ui/stat-card";
import { TabFilters } from "@/components/ui/tab-filters";
import { useToast } from "@/components/ui/toast";

import { LearningEditor } from "./learning-editor";
import {
  CATEGORY_META,
  CONTENT_TYPE_LABEL,
  formatMinutes,
  type LearningModuleDto,
  type LearningSubmit,
} from "./learning-types";

const PAGE_SIZE = 10;

type StatusTab = "all" | "published" | "draft";

interface LearningConsoleProps {
  modules: LearningModuleDto[];
}

export function LearningConsole({ modules }: LearningConsoleProps) {
  const toast = useToast();
  const [items, setItems] = useState(modules);
  const [tab, setTab] = useState<StatusTab>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<{ module: LearningModuleDto | null } | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<LearningModuleDto | null>(null);
  const [publishTarget, setPublishTarget] = useState<{
    module: LearningModuleDto;
    next: boolean;
  } | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<number>>(() => new Set());
  const [detail, setDetail] = useState<LearningModuleDto | null>(null);
  const tempIdRef = useRef(0);

  useEffect(() => {
    setItems(modules);
  }, [modules]);

  const publishedCount = items.filter((item) => item.isPublished).length;
  const draftCount = items.length - publishedCount;
  const lessonCount = items.reduce((total, item) => total + item.lessons.length, 0);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (tab === "published" && !item.isPublished) return false;
      if (tab === "draft" && item.isPublished) return false;
      if (!needle) return true;
      return [item.title, item.description ?? "", CATEGORY_META[item.category].label]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [items, query, tab]);

  useEffect(() => {
    setPage(1);
  }, [query, tab]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  function replaceItem(saved: LearningModuleDto, tempId?: number) {
    setItems((current) => {
      const withoutTemp =
        tempId !== undefined
          ? current.filter((item) => item.id !== tempId)
          : current;
      return withoutTemp.some((item) => item.id === saved.id)
        ? withoutTemp.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...withoutTemp];
    });
  }

  function nextTempId() {
    tempIdRef.current -= 1;
    return tempIdRef.current;
  }

  function markPending(id: number, pending: boolean) {
    setPendingIds((current) => {
      const next = new Set(current);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function optimisticFromPayload(
    payload: LearningSubmit,
    target: LearningModuleDto | null,
    id: number,
  ): LearningModuleDto {
    return {
      id,
      title: payload.input.title,
      category: payload.input.category,
      description: payload.input.description,
      coverImageUrl: payload.thumbnail
        ? URL.createObjectURL(payload.thumbnail)
        : payload.input.coverImageUrl,
      isPublished: payload.input.isPublished,
      completedCount: target?.completedCount ?? 0,
      createdAt: target?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lessons: payload.input.lessons.map((lesson, index) => ({
        id: lesson.id ?? -(index + 1),
        title: lesson.title,
        contentType: lesson.contentType,
        contentBody: lesson.contentBody,
        mediaUrl: lesson.mediaUrl,
        durationMinutes: lesson.durationMinutes,
        sortOrder: index,
      })),
    };
  }

  async function uploadFile(file: File): Promise<string> {
    const form = new FormData();
    form.append("file", file);
    const response = await fetch("/api/admin/learning/upload", {
      method: "POST",
      body: form,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.ok) {
      throw new Error(body?.error?.message ?? "A file could not be uploaded.");
    }
    return body.data.url as string;
  }

  function handleSave(payload: LearningSubmit) {
    const target = editor?.module ?? null;
    setEditor(null);

    const method = target ? "PUT" : "POST";
    const url = target
      ? `/api/admin/learning/modules/${target.id}`
      : "/api/admin/learning/modules";

    const tempId = target ? target.id : nextTempId();
    const optimistic = optimisticFromPayload(payload, target, tempId);

    // Show the change immediately; the network write happens in the background.
    setItems((current) =>
      target
        ? current.map((item) => (item.id === target.id ? optimistic : item))
        : [optimistic, ...current],
    );
    markPending(tempId, true);
    const pendingToast = toast.loading(
      target ? "Updating course…" : "Creating course…",
      { description: payload.input.title },
    );

    void (async () => {
      try {
        const coverImageUrl = payload.thumbnail
          ? await uploadFile(payload.thumbnail)
          : payload.input.coverImageUrl;

        const lessonUrls = await Promise.all(
          payload.lessonFiles.map((file, index) =>
            file ? uploadFile(file) : Promise.resolve(payload.input.lessons[index].mediaUrl),
          ),
        );

        const input = {
          ...payload.input,
          coverImageUrl,
          lessons: payload.input.lessons.map((lesson, index) => ({
            ...lesson,
            mediaUrl: lessonUrls[index] ?? lesson.mediaUrl,
          })),
        };

        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.ok) {
          throw new Error(body?.error?.message ?? "The course was not saved.");
        }
        markPending(tempId, false);
        replaceItem(body.data as LearningModuleDto, target ? undefined : tempId);
        pendingToast.success(target ? "Course updated" : "Course created", {
          description: input.isPublished
            ? "It is live in the learner catalog."
            : "It is saved as a draft.",
        });
      } catch (error) {
        markPending(tempId, false);
        setItems((current) =>
          target
            ? current.map((item) => (item.id === target.id ? target : item))
            : current.filter((item) => item.id !== tempId),
        );
        pendingToast.error("Couldn't save this course", {
          description:
            error instanceof Error && error.message
              ? error.message
              : "Nothing changed. Please try again.",
        });
      }
    })();
  }

  function handleDelete(module: LearningModuleDto) {
    const previous = items;
    setItems((current) => current.filter((item) => item.id !== module.id));
    const pendingToast = toast.loading("Deleting course…", {
      description: module.title,
    });

    void (async () => {
      try {
        const response = await fetch(`/api/admin/learning/modules/${module.id}`, {
          method: "DELETE",
        });
        if (!response.ok) throw new Error();
        pendingToast.success("Course deleted", {
          description: `"${module.title}" was removed from the catalog.`,
        });
      } catch {
        setItems(previous);
        pendingToast.error("Couldn't delete this course", {
          description: "It is still in the catalog. Please try again.",
        });
      }
    })();
  }

  function handlePublish(module: LearningModuleDto, next: boolean) {
    const previous = items;
    setItems((current) =>
      current.map((item) =>
        item.id === module.id ? { ...item, isPublished: next } : item,
      ),
    );
    const pendingToast = toast.loading(next ? "Publishing course…" : "Unpublishing course…", {
      description: module.title,
    });

    void (async () => {
      try {
        const response = await fetch(`/api/admin/learning/modules/${module.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isPublished: next }),
        });
        if (!response.ok) throw new Error();
        pendingToast.success(next ? "Course published" : "Course unpublished", {
          description: next
            ? `"${module.title}" is now visible to learners.`
            : `"${module.title}" is hidden from learners.`,
        });
      } catch {
        setItems(previous);
        pendingToast.error("Couldn't update this course", {
          description: "Its visibility did not change. Please try again.",
        });
      }
    })();
  }

  function handleDuplicate(module: LearningModuleDto) {
    const tempId = nextTempId();
    const optimistic: LearningModuleDto = {
      ...module,
      id: tempId,
      title: `${module.title} (copy)`,
      isPublished: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setItems((current) => [optimistic, ...current]);
    markPending(tempId, true);
    const pendingToast = toast.loading("Duplicating course…", {
      description: module.title,
    });

    void (async () => {
      try {
        const response = await fetch(
          `/api/admin/learning/modules/${module.id}/duplicate`,
          { method: "POST" },
        );
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.ok) throw new Error();
        markPending(tempId, false);
        replaceItem(body.data as LearningModuleDto, tempId);
        pendingToast.success("Course duplicated", {
          description: "The copy is saved as a draft.",
        });
      } catch {
        markPending(tempId, false);
        setItems((current) => current.filter((item) => item.id !== tempId));
        pendingToast.error("Couldn't duplicate this course", {
          description: "Nothing was created. Please try again.",
        });
      }
    })();
  }

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,4vw,2.4rem)] leading-[1.04] tracking-[-0.03em] text-ink">
            E-learning
          </h1>
          <p className="mt-1 max-w-[62ch] text-[0.8125rem] leading-[1.6] text-ink/55">
            Publish responsible ownership, behavior, and training courses, then
            track how learners progress.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={() => setEditor({ module: null })}>
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          New course
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard
          label="Published"
          value={publishedCount}
          hint="Visible to learners"
          icon={CheckCircle2}
          tone="moss"
        />
        <StatCard
          label="Drafts"
          value={draftCount}
          hint="Hidden from catalog"
          icon={FileText}
          tone="amber"
        />
        <StatCard
          label="Lessons"
          value={lessonCount}
          hint="Across all courses"
          icon={GraduationCap}
          tone="clay"
        />
      </div>

      <section className="overflow-hidden rounded-xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)]">
        <div className="flex flex-col gap-2 border-b border-ink/[0.07] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-ink/[0.07] bg-ink/[0.02] text-ink/40">
                <GraduationCap className="h-3.5 w-3.5" strokeWidth={1.9} />
              </span>
              <div>
                <p className="text-[0.75rem] font-semibold text-ink/75">
                  Course catalog
                </p>
                <p className="text-[0.75rem] text-ink/40">
                  {items.length} {items.length === 1 ? "course" : "courses"} ·{" "}
                  {lessonCount} lessons
                </p>
              </div>
            </div>
            <SearchInput
              value={query}
              onValueChange={setQuery}
              showIcon={false}
              label="Search courses"
              placeholder="Title or category"
              className="w-full sm:w-56"
            />
          </div>

          <TabFilters
            options={[
              { id: "all", label: "All", count: items.length },
              { id: "published", label: "Published", count: publishedCount },
              { id: "draft", label: "Drafts", count: draftCount },
            ]}
            value={tab}
            onChange={setTab}
            ariaLabel="Filter courses by status"
          />
        </div>

        {filtered.length === 0 ? (
          <SearchEmpty
            icon={BookOpen}
            title={items.length === 0 ? "No courses yet" : "No courses match"}
            description={
              items.length === 0
                ? "Create the first course to start teaching responsible pet ownership."
                : "Try a different search or status filter."
            }
            onClear={query ? () => setQuery("") : undefined}
            clearLabel="Clear search"
          />
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {paginated.map((module) => {
              const meta = CATEGORY_META[module.category];
              const pending = pendingIds.has(module.id);
              const lessonCount = module.lessons.length;
              const totalMinutes = module.lessons.reduce(
                (total, lesson) => total + (lesson.durationMinutes ?? 0),
                0,
              );
              return (
                <article
                  key={module.id}
                  className={`group relative flex flex-col overflow-hidden rounded-xl border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgba(20,30,25,0.04)] transition-shadow hover:shadow-[0_8px_24px_rgba(20,30,25,0.08)] ${
                    pending ? "opacity-60" : ""
                  }`}
                >
                  <button
                    type="button"
                    data-row-link
                    aria-label={`View ${module.title}`}
                    onClick={() => setDetail(module)}
                    className="absolute inset-0 z-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-clay/35"
                  />

                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-ink/[0.035]">
                    {module.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={module.coverImageUrl}
                        alt=""
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-ink/25">
                        <BookOpen className="h-8 w-8" strokeWidth={1.6} />
                      </span>
                    )}
                    <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                      <Badge tone={module.isPublished ? "success" : "warning"} surface="light">
                        {module.isPublished ? "Published" : "Draft"}
                      </Badge>
                    </div>
                  </div>

                  <div className="pointer-events-none flex flex-1 flex-col gap-2 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone} surface="light">
                        {meta.label}
                      </Badge>
                      {pending && (
                        <span className="inline-flex items-center gap-1 text-[0.75rem] font-medium text-ink/40">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-clay" />
                          Saving…
                        </span>
                      )}
                    </div>

                    <h3 className="line-clamp-2 text-[0.9375rem] font-semibold leading-[1.35] text-ink/85">
                      {module.title}
                    </h3>

                    {module.description && (
                      <p className="line-clamp-2 text-[0.75rem] leading-[1.55] text-ink/50">
                        {module.description}
                      </p>
                    )}

                    <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[0.75rem] text-ink/40">
                      <span>
                        {lessonCount} {lessonCount === 1 ? "lesson" : "lessons"}
                      </span>
                      <span>{formatMinutes(totalMinutes)}</span>
                    </p>

                    <div className="mt-2 flex items-center gap-2.5 overflow-hidden rounded-xl border border-moss/15 bg-gradient-to-r from-[#0F3A24] via-[#16603B] to-[#2E9A63] px-3 py-2.5 text-paper shadow-[0_8px_18px_-12px_rgba(15,58,36,0.7)]">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-inset ring-white/20">
                        <Users className="h-4 w-4" strokeWidth={2} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.8125rem] font-semibold leading-tight tabular-nums">
                          {module.completedCount}{" "}
                          {module.completedCount === 1 ? "resident" : "residents"}
                        </p>
                        <p className="mt-0.5 text-[0.6875rem] leading-tight text-white/65">
                          Completed all lessons
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/85">
                        Completed
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center gap-1 border-t border-ink/[0.06] px-3 py-2">
                    <Button
                      size="xs"
                      variant="tertiary"
                      disabled={pending}
                      onClick={() => setEditor({ module })}
                    >
                      <Pencil className="h-3 w-3" strokeWidth={2} />
                      Edit
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={pending}
                      onClick={() =>
                        setPublishTarget({ module, next: !module.isPublished })
                      }
                    >
                      {module.isPublished ? "Unpublish" : "Publish"}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={pending}
                      aria-label={`Duplicate ${module.title}`}
                      onClick={() => handleDuplicate(module)}
                    >
                      <Copy className="h-3 w-3" strokeWidth={2} />
                    </Button>
                    <Button
                      size="icon"
                      variant="dangerGhost"
                      disabled={pending}
                      className="ml-auto"
                      aria-label={`Delete ${module.title}`}
                      onClick={() => setDeleteTarget(module)}
                    >
                      <Trash2 className="h-3 w-3" strokeWidth={2} />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <Pagination
          page={currentPage}
          totalPages={totalPages}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          itemLabel="courses"
          onPageChange={setPage}
          className="border-t border-ink/[0.07] px-4 py-2.5"
        />
      </section>

      {editor && (
        <LearningEditor
          module={editor.module}
          onClose={() => setEditor(null)}
          onSubmit={handleSave}
        />
      )}

      {detail && (
        <CourseDetail
          course={detail}
          onClose={() => setDetail(null)}
          onEdit={() => {
            const target = detail;
            setDetail(null);
            setEditor({ module: target });
          }}
          onTogglePublish={() => {
            const target = detail;
            setDetail(null);
            setPublishTarget({ module: target, next: !target.isPublished });
          }}
        />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this course?"
        description={
          deleteTarget ? (
            <>
              <strong className="font-semibold text-ink/75">
                {deleteTarget.title}
              </strong>{" "}
              and its lessons will be removed from the catalog. Learner progress is
              kept for reporting but the course can no longer be opened.
            </>
          ) : null
        }
        tone="danger"
        confirmLabel="Delete course"
        onConfirm={() => {
          if (deleteTarget) handleDelete(deleteTarget);
        }}
      />

      <ConfirmDialog
        open={publishTarget !== null}
        onOpenChange={(open) => !open && setPublishTarget(null)}
        title={publishTarget?.next ? "Publish this course?" : "Unpublish this course?"}
        description={
          publishTarget ? (
            publishTarget.next ? (
              <>
                <strong className="font-semibold text-ink/75">
                  {publishTarget.module.title}
                </strong>{" "}
                will appear in the learner catalog and can be opened by anyone.
              </>
            ) : (
              <>
                <strong className="font-semibold text-ink/75">
                  {publishTarget.module.title}
                </strong>{" "}
                will be hidden from learners. Existing progress is kept.
              </>
            )
          ) : null
        }
        tone={publishTarget?.next ? "success" : "default"}
        confirmLabel={publishTarget?.next ? "Publish" : "Unpublish"}
        onConfirm={() => {
          if (publishTarget) handlePublish(publishTarget.module, publishTarget.next);
        }}
      />
    </div>
  );
}

function CourseDetail({
  course,
  onClose,
  onEdit,
  onTogglePublish,
}: {
  course: LearningModuleDto;
  onClose: () => void;
  onEdit: () => void;
  onTogglePublish: () => void;
}) {
  const meta = CATEGORY_META[course.category];
  const totalMinutes = course.lessons.reduce(
    (total, lesson) => total + (lesson.durationMinutes ?? 0),
    0,
  );

  return (
    <OverlayCard
      onClose={onClose}
      labelledBy="course-detail-title"
      eyebrow={meta.label}
      title={course.title}
      titleClassName="text-[1rem] font-semibold text-ink"
      panelClassName="sm:max-w-2xl"
      meta={
        <>
          <Badge tone={course.isPublished ? "success" : "warning"} surface="light">
            {course.isPublished ? "Published" : "Draft"}
          </Badge>
          <Badge tone={meta.tone} surface="light">
            {meta.label}
          </Badge>
        </>
      }
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="secondary" size="md" onClick={onTogglePublish}>
            {course.isPublished ? "Unpublish" : "Publish"}
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="secondary" size="md" onClick={onClose}>
              Close
            </Button>
            <Button variant="primary" size="md" onClick={onEdit}>
              <Pencil className="h-3 w-3" strokeWidth={2} />
              Edit course
            </Button>
          </div>
        </div>
      }
    >
      <ScrollArea className="max-h-[calc(92vh-13rem)]">
        <div className="space-y-4 px-5 py-4">
          {course.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={course.coverImageUrl}
              alt=""
              className="h-44 w-full rounded-xl border border-ink/[0.08] object-cover"
            />
          ) : (
            <div className="grid h-32 w-full place-items-center rounded-xl border border-dashed border-ink/15 bg-ink/[0.015] text-ink/25">
              <BookOpen className="h-7 w-7" strokeWidth={1.6} />
            </div>
          )}

          <p className="text-[0.8125rem] leading-[1.65] text-ink/60">
            {course.description || "No summary has been added for this course yet."}
          </p>

          <div className="grid grid-cols-3 gap-2">
            <DetailStat label="Lessons" value={course.lessons.length} />
            <DetailStat label="Duration" value={formatMinutes(totalMinutes)} />
            <DetailStat
              label="Residents completed"
              value={course.completedCount}
            />
          </div>

          <div>
            <p className="mb-1.5 text-[0.75rem] font-semibold text-ink/60">Lessons</p>
            <ol className="space-y-1.5">
              {course.lessons.map((lesson, index) => (
                <li
                  key={lesson.id}
                  className="flex items-center gap-2.5 rounded-lg border border-ink/[0.07] bg-white px-2.5 py-2"
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-ink/[0.05] text-[0.75rem] font-semibold tabular-nums text-ink/45">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.75rem] font-medium text-ink/75">
                      {lesson.title}
                    </p>
                    <p className="text-[0.75rem] text-ink/40">
                      {CONTENT_TYPE_LABEL[lesson.contentType]}
                      {lesson.durationMinutes
                        ? ` · ${formatMinutes(lesson.durationMinutes)}`
                        : ""}
                    </p>
                  </div>
                  {lesson.mediaUrl && (
                    <a
                      href={lesson.mediaUrl}
                      target="_blank"
                      rel="noreferrer"
                      title="Open attachment in a new tab"
                      className="group/file flex shrink-0 items-center gap-1.5 rounded-md border border-ink/[0.08] bg-white p-1 transition-colors hover:border-clay/40 hover:bg-clay/[0.04]"
                    >
                      {lesson.contentType === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={lesson.mediaUrl}
                          alt={lesson.title}
                          className="h-8 w-8 rounded object-cover"
                        />
                      ) : (
                        <span className="grid h-8 w-8 place-items-center rounded bg-ink/[0.04] text-ink/45">
                          <FileText className="h-4 w-4" strokeWidth={1.8} />
                        </span>
                      )}
                      <span className="hidden text-[0.75rem] font-medium text-clay sm:inline">
                        View
                      </span>
                      <ExternalLink className="mr-0.5 h-3 w-3 text-ink/35" />
                    </a>
                  )}
                </li>
              ))}
            </ol>
          </div>

          <p className="text-[0.75rem] text-ink/35">
            Created {shortDate(course.createdAt)} · Updated {shortDate(course.updatedAt)}
          </p>
        </div>
      </ScrollArea>
    </OverlayCard>
  );
}

function shortDate(iso: string): string {
  return iso.slice(0, 10);
}

function DetailStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border border-ink/[0.07] bg-ink/[0.012] px-2.5 py-2">
      <p className="text-[0.75rem] font-semibold uppercase tracking-[0.09em] text-ink/35">
        {label}
      </p>
      <p className="mt-0.5 text-[0.875rem] font-semibold tabular-nums text-ink/80">
        {value}
      </p>
    </div>
  );
}

