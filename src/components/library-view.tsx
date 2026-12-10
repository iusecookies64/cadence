"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { ChapterStatus, SubjectColorKey, TopicStage } from "@/db/schema";
import { SUBJECT_COLORS, getSubjectColor } from "@/lib/colors";
import type { LibraryChapterDTO, LibraryData, LibrarySubjectDTO } from "@/lib/queries";
import { WEEKLY_TARGET_REVIEWS, formatCompactDate } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { useToast } from "./toast-provider";

type StatusFilter = "all" | ChapterStatus;

const STAGE_BADGE: Record<TopicStage, { label: string; cls: string }> = {
  day0: { label: "Same-day", cls: "border-day0-line bg-day0-soft text-day0" },
  day3: { label: "3-day", cls: "border-day3-line bg-day3-soft text-day3" },
  weekly: { label: "Sunday", cls: "border-weekly-line bg-weekly-soft text-weekly" },
  solidified: { label: "Solidified", cls: "border-line bg-paper text-ink-muted" },
};

export function LibraryView({ data }: { data: LibraryData }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [, startTransition] = useTransition();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  // Create subject
  const [showNewSubject, setShowNewSubject] = useState(data.subjects.length === 0);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectColor, setNewSubjectColor] = useState<SubjectColorKey>("forest");
  const [creatingSubject, setCreatingSubject] = useState(false);

  // Edit subject
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubjectName, setEditSubjectName] = useState("");
  const [editSubjectColor, setEditSubjectColor] = useState<SubjectColorKey>("forest");

  // Add chapter inside subject
  const [addingChapterFor, setAddingChapterFor] = useState<string | null>(null);
  const [newChapterName, setNewChapterName] = useState("");
  const [newChapterNotes, setNewChapterNotes] = useState("");
  const [creatingChapter, setCreatingChapter] = useState(false);

  // Expanded chapters + inline topic creation
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(new Set());
  const [quickTopicByChapter, setQuickTopicByChapter] = useState<Record<string, string>>({});
  const [addingTopicFor, setAddingTopicFor] = useState<string | null>(null);

  // Edit chapter
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [editChapterName, setEditChapterName] = useState("");
  const [editChapterNotes, setEditChapterNotes] = useState("");

  // Confirm delete state (stores `subject:<id>` or `chapter:<id>`)
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.subjects
      .map((subject) => {
        const subjectMatches = q.length > 0 && subject.name.toLowerCase().includes(q);
        const chapters = subject.chapters.filter((chapter) => {
          if (statusFilter !== "all" && chapter.status !== statusFilter) return false;
          if (!q || subjectMatches) return true;
          if (chapter.name.toLowerCase().includes(q)) return true;
          return chapter.topics.some((t) => t.title.toLowerCase().includes(q));
        });
        const keepEmptySubject = statusFilter === "all" && (!q || subjectMatches);
        if (chapters.length === 0 && !keepEmptySubject) return null;
        return { ...subject, chapters };
      })
      .filter((s): s is LibrarySubjectDTO => s !== null);
  }, [data.subjects, statusFilter, search]);

  const handleCreateSubject = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim() || creatingSubject) return;
    setCreatingSubject(true);
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newSubjectName.trim(), color: newSubjectColor }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: payload.error || "Could not create subject.", tone: "error" });
        return;
      }
      setNewSubjectName("");
      setShowNewSubject(false);
      setAddingChapterFor(payload.subject.id);
      showToast({ message: `Created subject "${payload.subject.name}".` });
      refresh();
    } finally {
      setCreatingSubject(false);
    }
  };

  const handleSaveSubject = async (subjectId: string) => {
    if (!editSubjectName.trim()) return;
    setBusyId(subjectId);
    try {
      const res = await fetch(`/api/subjects/${subjectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editSubjectName.trim(), color: editSubjectColor }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: payload.error || "Could not update subject.", tone: "error" });
        return;
      }
      setEditingSubjectId(null);
      showToast({ message: "Subject updated." });
      refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSubject = async (subject: LibrarySubjectDTO) => {
    setBusyId(subject.id);
    try {
      const res = await fetch(`/api/subjects/${subject.id}`, { method: "DELETE" });
      if (!res.ok) {
        showToast({ message: "Could not delete subject.", tone: "error" });
        return;
      }
      setConfirmDeleteKey(null);
      showToast({ message: `Deleted "${subject.name}".` });
      refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateChapter = async (subjectId: string) => {
    if (!newChapterName.trim() || creatingChapter) return;
    setCreatingChapter(true);
    try {
      const res = await fetch("/api/chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId,
          name: newChapterName.trim(),
          notes: newChapterNotes.trim() || null,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: payload.error || "Could not create chapter.", tone: "error" });
        return;
      }
      setNewChapterName("");
      setNewChapterNotes("");
      setAddingChapterFor(null);
      setExpandedChapters((prev) => new Set(prev).add(payload.chapter.id));
      showToast({ message: `Created chapter "${payload.chapter.name}".` });
      refresh();
    } finally {
      setCreatingChapter(false);
    }
  };

  const handleSaveChapter = async (chapterId: string) => {
    if (!editChapterName.trim()) return;
    setBusyId(chapterId);
    try {
      const res = await fetch(`/api/chapters/${chapterId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editChapterName.trim(),
          notes: editChapterNotes.trim() || null,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: payload.error || "Could not update chapter.", tone: "error" });
        return;
      }
      setEditingChapterId(null);
      showToast({ message: "Chapter updated." });
      refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleChapterStatus = async (chapter: LibraryChapterDTO, status: ChapterStatus) => {
    setBusyId(chapter.id);
    try {
      const res = await fetch(`/api/chapters/${chapter.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: payload.error || "Could not update chapter status.", tone: "error" });
        return;
      }
      const message =
        status === "completed"
          ? chapter.status === "retired"
            ? chapter.remainingTopicCount === 0
              ? `Restored "${chapter.name}" to monthly FIFO rotation.`
              : `Restored "${chapter.name}" — will enter monthly rotation once its ${chapter.remainingTopicCount} remaining topic${chapter.remainingTopicCount === 1 ? "" : "s"} finish weekly revisions.`
            : chapter.remainingTopicCount === 0
              ? `"${chapter.name}" completed — ready for the next Monthly Sunday.`
              : `"${chapter.name}" completed — will enter monthly rotation once its ${chapter.remainingTopicCount} remaining topic${chapter.remainingTopicCount === 1 ? "" : "s"} finish weekly revisions.`
          : status === "retired"
            ? `Retired "${chapter.name}" from monthly rotation.`
            : `Reopened "${chapter.name}" as in progress.`;
      showToast({ message });
      refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteChapter = async (chapter: LibraryChapterDTO) => {
    setBusyId(chapter.id);
    try {
      const res = await fetch(`/api/chapters/${chapter.id}`, { method: "DELETE" });
      if (!res.ok) {
        showToast({ message: "Could not delete chapter.", tone: "error" });
        return;
      }
      setConfirmDeleteKey(null);
      showToast({ message: `Deleted chapter "${chapter.name}".` });
      refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickAddTopic = async (chapterId: string) => {
    const title = (quickTopicByChapter[chapterId] ?? "").trim();
    if (!title || addingTopicFor === chapterId) return;
    setAddingTopicFor(chapterId);
    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapterId, title, learnedDate: data.today }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: payload.error || "Could not add topic.", tone: "error" });
        return;
      }
      setQuickTopicByChapter((prev) => ({ ...prev, [chapterId]: "" }));
      showToast({ message: "Topic logged to Same-Day queue." });
      refresh();
    } finally {
      setAddingTopicFor(null);
    }
  };

  const handleResetTopic = async (topicId: string, title: string) => {
    const res = await fetch(`/api/topics/${topicId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    if (!res.ok) {
      showToast({ message: "Could not reset topic.", tone: "error" });
      return;
    }
    showToast({ message: `Moved "${title}" back to Same-Day queue.` });
    refresh();
  };

  const handleDeleteTopic = async (topicId: string) => {
    const res = await fetch(`/api/topics/${topicId}`, { method: "DELETE" });
    if (!res.ok) {
      showToast({ message: "Could not delete topic.", tone: "error" });
      return;
    }
    showToast({ message: "Topic deleted." });
    refresh();
  };

  const toggleChapter = (id: string) => {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-subtle">
            Curriculum map
          </p>
          <h1 className="font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            Library
          </h1>
          <p className="text-xs text-ink-muted">
            {data.stats.subjectCount} subjects · {data.stats.chapterCount} chapters (
            {data.stats.monthlyReadyChapters} in monthly rotation) · {data.stats.topicCount} topics
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewSubject((prev) => !prev)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-ink px-4 text-xs font-medium text-paper transition hover:bg-ink-hover"
        >
          <Plus className="h-4 w-4" />
          New subject
        </button>
      </header>

      {/* New Subject Panel */}
      {showNewSubject && (
        <form
          onSubmit={handleCreateSubject}
          className="animate-fade-up flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-xs"
        >
          <input
            type="text"
            autoFocus
            value={newSubjectName}
            onChange={(e) => setNewSubjectName(e.target.value)}
            maxLength={120}
            placeholder="Subject name (e.g. Distributed Systems, Linear Algebra, Biology)"
            className="h-10 min-w-[220px] flex-1 rounded-xl border border-line-strong bg-paper/50 px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-ink focus:bg-card focus:outline-none"
          />
          <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Choose color">
            {SUBJECT_COLORS.map((color) => (
              <button
                key={color.key}
                type="button"
                role="radio"
                aria-checked={newSubjectColor === color.key}
                aria-label={color.label}
                onClick={() => setNewSubjectColor(color.key)}
                style={{ backgroundColor: color.swatch }}
                className={cn(
                  "h-5 w-5 rounded-full transition",
                  newSubjectColor === color.key
                    ? "ring-2 ring-ink ring-offset-2 ring-offset-card"
                    : "opacity-65 hover:opacity-100",
                )}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              disabled={creatingSubject || !newSubjectName.trim()}
              className="h-10 rounded-xl bg-ink px-4 text-xs font-medium text-paper transition hover:bg-ink-hover disabled:opacity-50"
            >
              {creatingSubject ? "Creating..." : "Create"}
            </button>
            {data.subjects.length > 0 && (
              <button
                type="button"
                onClick={() => setShowNewSubject(false)}
                className="rounded-xl p-2 text-ink-subtle hover:bg-paper hover:text-ink"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </form>
      )}

      {/* Search & Status Filters */}
      {data.subjects.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-linen/80 p-1">
            {(
              [
                { id: "all", label: "All", count: data.stats.chapterCount },
                { id: "in_progress", label: "In progress", count: data.stats.inProgressChapters },
                { id: "completed", label: "Completed", count: data.stats.completedChapters },
                { id: "retired", label: "Retired", count: data.stats.retiredChapters },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                  statusFilter === tab.id ? "bg-card text-ink shadow-xs" : "text-ink-muted hover:text-ink",
                )}
              >
                {tab.label}
                <span className="tabular-nums font-mono text-[11px] text-ink-subtle">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter subjects, chapters, topics..."
              className="h-9 w-full rounded-xl border border-line bg-card pr-3 pl-8 text-xs text-ink placeholder:text-ink-subtle focus:border-ink focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Subject List */}
      {filteredSubjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-card/50 px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">
            {data.subjects.length === 0 ? "No subjects yet." : "No matching chapters found."}
          </p>
          <p className="mt-1 text-xs text-ink-subtle">
            {data.subjects.length === 0
              ? "Create your first subject above, add a chapter, and mark it completed once finished to rotate it monthly."
              : "Try clearing the search query or switching the chapter status filter."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSubjects.map((subject) => {
            const color = getSubjectColor(subject.color);
            const isEditingSubject = editingSubjectId === subject.id;
            const subjectTopicTotal = subject.chapters.reduce((acc, c) => acc + c.topics.length, 0);
            const confirmSubjectDelete = confirmDeleteKey === `subject:${subject.id}`;

            return (
              <section
                key={subject.id}
                className="overflow-hidden rounded-2xl border border-line bg-card shadow-xs"
              >
                {/* Subject Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/80 bg-paper/45 px-5 py-3.5">
                  {isEditingSubject ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        value={editSubjectName}
                        onChange={(e) => setEditSubjectName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveSubject(subject.id);
                          if (e.key === "Escape") setEditingSubjectId(null);
                        }}
                        className="h-8 min-w-[180px] flex-1 rounded-lg border border-line-strong bg-card px-2.5 text-sm font-medium text-ink focus:border-ink focus:outline-none"
                      />
                      <div className="flex items-center gap-1.5">
                        {SUBJECT_COLORS.map((swatch) => (
                          <button
                            key={swatch.key}
                            type="button"
                            onClick={() => setEditSubjectColor(swatch.key)}
                            style={{ backgroundColor: swatch.swatch }}
                            aria-label={swatch.label}
                            className={cn(
                              "h-4 w-4 rounded-full",
                              editSubjectColor === swatch.key
                                ? "ring-2 ring-ink ring-offset-2 ring-offset-paper"
                                : "opacity-60 hover:opacity-100",
                            )}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={busyId === subject.id}
                        onClick={() => handleSaveSubject(subject.id)}
                        className="rounded-lg bg-ink px-2.5 py-1 text-xs font-medium text-paper"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSubjectId(null)}
                        className="rounded-lg px-2 py-1 text-xs text-ink-subtle hover:text-ink"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2.5">
                        <span className={cn("h-3 w-3 rounded-full", color.dot)} />
                        <h2 className="text-base font-semibold text-ink">{subject.name}</h2>
                        <span className="font-mono text-[11px] text-ink-subtle">
                          {subject.chapters.length} ch · {subjectTopicTotal} topics
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {confirmSubjectDelete ? (
                          <div className="flex items-center gap-1.5 rounded-lg border border-day3-line bg-day3-soft px-2.5 py-1 text-xs">
                            <span className="text-day3">Delete subject &amp; all chapters?</span>
                            <button
                              type="button"
                              disabled={busyId === subject.id}
                              onClick={() => handleDeleteSubject(subject)}
                              className="font-semibold text-day3 underline"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="text-ink-muted"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setAddingChapterFor((prev) =>
                                  prev === subject.id ? null : subject.id,
                                );
                                setNewChapterName("");
                                setNewChapterNotes("");
                              }}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-card px-2.5 text-xs font-medium text-ink transition hover:border-line-strong"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Chapter
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit ${subject.name}`}
                              onClick={() => {
                                setEditingSubjectId(subject.id);
                                setEditSubjectName(subject.name);
                                setEditSubjectColor(subject.color);
                              }}
                              className="rounded-lg p-1.5 text-ink-subtle hover:bg-linen hover:text-ink"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${subject.name}`}
                              onClick={() => setConfirmDeleteKey(`subject:${subject.id}`)}
                              className="rounded-lg p-1.5 text-ink-subtle hover:bg-day3-soft hover:text-day3"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Inline New Chapter Form */}
                {addingChapterFor === subject.id && (
                  <div className="animate-fade-up space-y-2 border-b border-line bg-linen/45 px-5 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        value={newChapterName}
                        onChange={(e) => setNewChapterName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleCreateChapter(subject.id);
                          if (e.key === "Escape") setAddingChapterFor(null);
                        }}
                        maxLength={180}
                        placeholder="Chapter name (e.g. Ch. 2 — Consensus & Raft)"
                        className="h-9 min-w-[220px] flex-1 rounded-lg border border-line-strong bg-card px-3 text-xs text-ink focus:border-ink focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={creatingChapter || !newChapterName.trim()}
                        onClick={() => handleCreateChapter(subject.id)}
                        className="inline-flex h-9 items-center gap-1 rounded-lg bg-ink px-3.5 text-xs font-medium text-paper disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Add chapter
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingChapterFor(null)}
                        className="rounded-lg p-2 text-ink-subtle hover:text-ink"
                        aria-label="Cancel"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={newChapterNotes}
                      onChange={(e) => setNewChapterNotes(e.target.value)}
                      maxLength={2000}
                      placeholder="Optional resource link, textbook pages, or study note..."
                      className="h-8 w-full rounded-lg border border-line bg-card/90 px-3 text-xs text-ink placeholder:text-ink-subtle focus:border-ink focus:outline-none"
                    />
                  </div>
                )}

                {/* Chapters */}
                {subject.chapters.length === 0 ? (
                  <p className="px-5 py-5 text-xs text-ink-subtle">
                    No chapters yet. Click <strong>+ Chapter</strong> to start logging topics here.
                  </p>
                ) : (
                  <ul className="divide-y divide-line/70">
                    {subject.chapters.map((chapter) => {
                      const expanded = expandedChapters.has(chapter.id);
                      const isEditingChapter = editingChapterId === chapter.id;
                      const confirmChapterDelete = confirmDeleteKey === `chapter:${chapter.id}`;
                      const isBusy = busyId === chapter.id;

                      return (
                        <li key={chapter.id} className="px-4 py-3.5 sm:px-5">
                          {isEditingChapter ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                autoFocus
                                value={editChapterName}
                                onChange={(e) => setEditChapterName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handleSaveChapter(chapter.id);
                                  if (e.key === "Escape") setEditingChapterId(null);
                                }}
                                className="h-9 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-ink focus:border-ink focus:outline-none"
                              />
                              <textarea
                                rows={2}
                                value={editChapterNotes}
                                onChange={(e) => setEditChapterNotes(e.target.value)}
                                placeholder="Chapter notes or reference pages..."
                                className="w-full rounded-lg border border-line bg-paper/50 px-3 py-1.5 text-xs text-ink focus:border-ink focus:outline-none"
                              />
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy || !editChapterName.trim()}
                                  onClick={() => handleSaveChapter(chapter.id)}
                                  className="rounded-lg bg-ink px-3 py-1 text-xs font-medium text-paper"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingChapterId(null)}
                                  className="rounded-lg border border-line px-2.5 py-1 text-xs text-ink-muted"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                              <button
                                type="button"
                                onClick={() => toggleChapter(chapter.id)}
                                className="flex min-w-0 flex-1 items-start gap-2 text-left"
                              >
                                {expanded ? (
                                  <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" />
                                ) : (
                                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" />
                                )}
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-medium text-ink">
                                      {chapter.name}
                                    </span>
                                    {chapter.isPendingMonthly ? (
                                      <span className="rounded-full border border-monthly-line bg-monthly-soft px-2 py-0.5 text-[10px] font-medium text-monthly">
                                        In active monthly queue
                                      </span>
                                    ) : chapter.status === "completed" &&
                                      chapter.isMonthlyEligible ? (
                                      <span className="rounded-full border border-weekly-line bg-weekly-soft px-2 py-0.5 text-[10px] font-medium text-weekly">
                                        Monthly rotation
                                      </span>
                                    ) : chapter.status === "completed" ? (
                                      <span
                                        title="Enters monthly FIFO rotation automatically once all topics complete 4 Sunday revisions."
                                        className="rounded-full border border-day3-line bg-day3-soft px-2 py-0.5 text-[10px] font-medium text-day3"
                                      >
                                        Waiting on weekly ({chapter.solidifiedTopicCount}/
                                        {chapter.topics.length})
                                      </span>
                                    ) : chapter.status === "retired" ? (
                                      <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-medium text-ink-subtle">
                                        Retired
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-2.5 text-xs text-ink-subtle">
                                    <span>
                                      {chapter.topics.length} topic
                                      {chapter.topics.length === 1 ? "" : "s"}
                                    </span>
                                    {chapter.completedDate && chapter.status !== "in_progress" && (
                                      <span>
                                        Completed {formatCompactDate(chapter.completedDate, true)}
                                      </span>
                                    )}
                                    {chapter.monthlyReviewCount > 0 && (
                                      <span>{chapter.monthlyReviewCount}× monthly revised</span>
                                    )}
                                  </div>
                                </div>
                              </button>

                              <div className="flex flex-wrap items-center gap-1 pl-6 sm:pl-0">
                                {confirmChapterDelete ? (
                                  <div className="flex items-center gap-1.5 rounded-lg border border-day3-line bg-day3-soft px-2.5 py-1 text-xs">
                                    <span className="text-day3">Delete chapter?</span>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleDeleteChapter(chapter)}
                                      className="font-semibold text-day3 underline"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(null)}
                                      className="text-ink-muted"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    {chapter.status === "in_progress" && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleChapterStatus(chapter, "completed")}
                                        title="Marks this chapter finished. Enters monthly FIFO rotation once all of its topics finish 4 Sunday revisions."
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-weekly-line bg-weekly-soft px-2.5 py-1.5 text-xs font-medium text-weekly transition hover:bg-weekly-soft-hover disabled:opacity-50"
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Mark completed
                                      </button>
                                    )}
                                    {chapter.status === "completed" && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() =>
                                            handleChapterStatus(chapter, "in_progress")
                                          }
                                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-ink-subtle hover:bg-linen hover:text-ink"
                                        >
                                          <RotateCcw className="h-3 w-3" />
                                          Reopen
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleChapterStatus(chapter, "retired")}
                                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-ink-subtle hover:bg-linen hover:text-ink"
                                        >
                                          <Archive className="h-3 w-3" />
                                          Retire
                                        </button>
                                      </>
                                    )}
                                    {chapter.status === "retired" && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleChapterStatus(chapter, "completed")}
                                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-medium text-ink hover:border-line-strong"
                                      >
                                        <ArchiveRestore className="h-3.5 w-3.5" />
                                        Restore
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      aria-label={`Edit ${chapter.name}`}
                                      onClick={() => {
                                        setEditingChapterId(chapter.id);
                                        setEditChapterName(chapter.name);
                                        setEditChapterNotes(chapter.notes ?? "");
                                      }}
                                      className="rounded-lg p-1.5 text-ink-subtle hover:bg-linen hover:text-ink"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Delete ${chapter.name}`}
                                      onClick={() => setConfirmDeleteKey(`chapter:${chapter.id}`)}
                                      className="rounded-lg p-1.5 text-ink-subtle hover:bg-day3-soft hover:text-day3"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Expanded Topics inside Chapter */}
                          {expanded && (
                            <div className="mt-3 ml-6 space-y-3 rounded-xl border border-line bg-paper/55 p-3.5">
                              {chapter.notes && (
                                <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink-muted">
                                  {chapter.notes}
                                </p>
                              )}

                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={quickTopicByChapter[chapter.id] ?? ""}
                                  onChange={(e) =>
                                    setQuickTopicByChapter((prev) => ({
                                      ...prev,
                                      [chapter.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleQuickAddTopic(chapter.id);
                                    }
                                  }}
                                  placeholder="Add a topic directly to this chapter..."
                                  className="h-8 flex-1 rounded-lg border border-line bg-card px-3 text-xs text-ink placeholder:text-ink-subtle focus:border-ink focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={
                                    addingTopicFor === chapter.id ||
                                    !(quickTopicByChapter[chapter.id] ?? "").trim()
                                  }
                                  onClick={() => handleQuickAddTopic(chapter.id)}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-ink px-3 text-xs font-medium text-paper disabled:opacity-45"
                                >
                                  <Plus className="h-3 w-3" />
                                  Log
                                </button>
                              </div>

                              {chapter.topics.length === 0 ? (
                                <p className="text-xs text-ink-subtle">
                                  No topics logged in this chapter yet.
                                </p>
                              ) : (
                                <ul className="divide-y divide-line/60">
                                  {chapter.topics.map((topic) => {
                                    const badge = STAGE_BADGE[topic.stage];
                                    return (
                                      <li
                                        key={topic.id}
                                        className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <p className="text-ink">{topic.title}</p>
                                          <p className="mt-0.5 text-[11px] text-ink-subtle">
                                            Learned {formatCompactDate(topic.learnedDate, true)}
                                            {topic.nextDueDate
                                              ? ` · Due ${formatCompactDate(topic.nextDueDate)}`
                                              : ""}
                                          </p>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                          <span
                                            className={cn(
                                              "rounded-full border px-2 py-0.5 font-mono text-[10px]",
                                              badge.cls,
                                            )}
                                          >
                                            {badge.label}
                                            {topic.stage === "weekly"
                                              ? ` ${topic.weeklyCompletedCount}/${WEEKLY_TARGET_REVIEWS}`
                                              : ""}
                                          </span>
                                          {topic.stage !== "day0" && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleResetTopic(topic.id, topic.title)
                                              }
                                              title="Restart topic in Same-Day queue"
                                              className="rounded p-1 text-ink-subtle hover:bg-card hover:text-ink"
                                            >
                                              <RotateCcw className="h-3 w-3" />
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteTopic(topic.id)}
                                            title="Delete topic"
                                            className="rounded p-1 text-ink-subtle hover:bg-day3-soft hover:text-day3"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </button>
                                        </div>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
