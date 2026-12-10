"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Calendar, Check, FileText, Plus, X } from "lucide-react";
import { SUBJECT_COLORS } from "@/lib/colors";
import { formatCompactDate } from "@/lib/schedule";
import type { ChapterOptionDTO, SubjectOptionDTO } from "@/lib/queries";
import type { SubjectColorKey } from "@/db/schema";
import { cn } from "@/lib/utils";
import { useToast } from "./toast-provider";

interface QuickLogBarProps {
  today: string;
  subjects: SubjectOptionDTO[];
  chapters: ChapterOptionDTO[];
  onDataChanged: () => void;
}

export function QuickLogBar({ today, subjects, chapters, onDataChanged }: QuickLogBarProps) {
  const { showToast } = useToast();
  const topicInputRef = useRef<HTMLInputElement>(null);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id ?? "");
  const [selectedChapterId, setSelectedChapterId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [learnedDate, setLearnedDate] = useState(today);
  const [showNotes, setShowNotes] = useState(false);
  const [showDate, setShowDate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Inline create subject
  const [addingSubject, setAddingSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectColor, setNewSubjectColor] = useState<SubjectColorKey>("forest");
  const [creatingSubject, setCreatingSubject] = useState(false);

  // Inline create chapter
  const [addingChapter, setAddingChapter] = useState(false);
  const [newChapterName, setNewChapterName] = useState("");
  const [creatingChapter, setCreatingChapter] = useState(false);

  // Keep local selections aligned when prop lists refresh
  useEffect(() => {
    if (subjects.length === 0) {
      setSelectedSubjectId("");
      return;
    }
    if (!subjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  const subjectChapters = useMemo(() => {
    return chapters.filter((c) => c.subjectId === selectedSubjectId && c.status !== "retired");
  }, [chapters, selectedSubjectId]);

  const activeChapters = useMemo(
    () => subjectChapters.filter((c) => c.status === "in_progress"),
    [subjectChapters],
  );
  const completedChapters = useMemo(
    () => subjectChapters.filter((c) => c.status === "completed"),
    [subjectChapters],
  );

  useEffect(() => {
    if (subjectChapters.length === 0) {
      setSelectedChapterId("");
      return;
    }
    if (!subjectChapters.some((c) => c.id === selectedChapterId)) {
      setSelectedChapterId(activeChapters[0]?.id ?? subjectChapters[0].id);
    }
  }, [subjectChapters, activeChapters, selectedChapterId]);

  const handleCreateSubject = async () => {
    const trimmed = newSubjectName.trim();
    if (!trimmed || creatingSubject) return;
    setCreatingSubject(true);
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, color: newSubjectColor }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: data.error || "Could not create subject.", tone: "error" });
        return;
      }
      setSelectedSubjectId(data.subject.id);
      setNewSubjectName("");
      setAddingSubject(false);
      setAddingChapter(true);
      showToast({ message: `Created subject "${data.subject.name}".` });
      onDataChanged();
    } finally {
      setCreatingSubject(false);
    }
  };

  const handleCreateChapter = async () => {
    const trimmed = newChapterName.trim();
    if (!trimmed || !selectedSubjectId || creatingChapter) return;
    setCreatingChapter(true);
    try {
      const res = await fetch("/api/chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectId: selectedSubjectId, name: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: data.error || "Could not create chapter.", tone: "error" });
        return;
      }
      setSelectedChapterId(data.chapter.id);
      setNewChapterName("");
      setAddingChapter(false);
      showToast({ message: `Added chapter "${data.chapter.name}".` });
      onDataChanged();
      setTimeout(() => topicInputRef.current?.focus(), 60);
    } finally {
      setCreatingChapter(false);
    }
  };

  const handleSubmitTopic = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    if (!selectedChapterId) {
      showToast({ message: "Create or select a chapter first.", tone: "error" });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapterId: selectedChapterId,
          title: trimmed,
          notes: notes.trim() || null,
          learnedDate,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: data.error || "Could not log topic.", tone: "error" });
        return;
      }
      setTitle("");
      setNotes("");
      setShowNotes(false);
      showToast({
        message:
          learnedDate === today
            ? "Logged to end-of-day queue."
            : `Logged for ${formatCompactDate(learnedDate)}.`,
      });
      onDataChanged();
      topicInputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Log learned topic"
      className="rounded-2xl border border-line bg-card p-4 shadow-xs sm:p-5"
    >
      <form onSubmit={handleSubmitTopic} className="space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {/* Subject dropdown */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="quick-subject" className="sr-only">
              Subject
            </label>
            <select
              id="quick-subject"
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                setAddingChapter(false);
              }}
              disabled={subjects.length === 0}
              className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-paper/70 px-3 text-xs font-medium text-ink transition focus:border-ink focus:bg-card focus:outline-none disabled:text-ink-subtle"
            >
              {subjects.length === 0 ? (
                <option value="">No subjects yet — add one →</option>
              ) : (
                subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={() => {
                setAddingSubject((prev) => !prev);
                setAddingChapter(false);
              }}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition",
                addingSubject
                  ? "border-ink bg-ink text-paper"
                  : "border-line bg-card text-ink-muted hover:border-line-strong hover:text-ink",
              )}
            >
              <Plus className="h-3.5 w-3.5" />
              Subject
            </button>
          </div>

          {/* Chapter dropdown */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="quick-chapter" className="sr-only">
              Chapter
            </label>
            <select
              id="quick-chapter"
              value={selectedChapterId}
              onChange={(e) => setSelectedChapterId(e.target.value)}
              disabled={!selectedSubjectId || subjectChapters.length === 0}
              className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-paper/70 px-3 text-xs font-medium text-ink transition focus:border-ink focus:bg-card focus:outline-none disabled:text-ink-subtle"
            >
              {!selectedSubjectId ? (
                <option value="">Pick a subject first</option>
              ) : subjectChapters.length === 0 ? (
                <option value="">No chapters yet — add one →</option>
              ) : (
                <>
                  {activeChapters.length > 0 && (
                    <optgroup label="In progress">
                      {activeChapters.map((chapter) => (
                        <option key={chapter.id} value={chapter.id}>
                          {chapter.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {completedChapters.length > 0 && (
                    <optgroup label="Completed (in monthly rotation)">
                      {completedChapters.map((chapter) => (
                        <option key={chapter.id} value={chapter.id}>
                          {chapter.name} ✓
                        </option>
                      ))}
                    </optgroup>
                  )}
                </>
              )}
            </select>
            <button
              type="button"
              disabled={!selectedSubjectId}
              onClick={() => {
                setAddingChapter((prev) => !prev);
                setAddingSubject(false);
              }}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45",
                addingChapter
                  ? "border-ink bg-ink text-paper"
                  : "border-line bg-card text-ink-muted hover:border-line-strong hover:text-ink",
              )}
            >
              <Plus className="h-3.5 w-3.5" />
              Chapter
            </button>
          </div>
        </div>

        {/* Inline Subject Drawer */}
        {addingSubject && (
          <div className="animate-fade-up flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper/80 p-3">
            <input
              type="text"
              autoFocus
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCreateSubject();
                } else if (e.key === "Escape") {
                  setAddingSubject(false);
                }
              }}
              placeholder="New subject name (e.g. Operating Systems)"
              maxLength={120}
              className="h-9 min-w-[200px] flex-1 rounded-lg border border-line-strong bg-card px-3 text-xs text-ink focus:border-ink focus:outline-none"
            />
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Subject color">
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
                      ? "ring-2 ring-ink ring-offset-2 ring-offset-paper"
                      : "opacity-65 hover:opacity-100",
                  )}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={creatingSubject || !newSubjectName.trim()}
                onClick={handleCreateSubject}
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-ink px-3 text-xs font-medium text-paper transition hover:bg-ink-hover disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                Add
              </button>
              <button
                type="button"
                onClick={() => setAddingSubject(false)}
                aria-label="Cancel new subject"
                className="rounded-lg p-2 text-ink-subtle hover:bg-card hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Inline Chapter Drawer */}
        {addingChapter && selectedSubjectId && (
          <div className="animate-fade-up flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper/80 p-3">
            <input
              type="text"
              autoFocus
              value={newChapterName}
              onChange={(e) => setNewChapterName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCreateChapter();
                } else if (e.key === "Escape") {
                  setAddingChapter(false);
                }
              }}
              placeholder="New chapter name (e.g. Ch. 4 — Virtual Memory)"
              maxLength={180}
              className="h-9 min-w-[200px] flex-1 rounded-lg border border-line-strong bg-card px-3 text-xs text-ink focus:border-ink focus:outline-none"
            />
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={creatingChapter || !newChapterName.trim()}
                onClick={handleCreateChapter}
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-ink px-3 text-xs font-medium text-paper transition hover:bg-ink-hover disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                Add
              </button>
              <button
                type="button"
                onClick={() => setAddingChapter(false)}
                aria-label="Cancel new chapter"
                className="rounded-lg p-2 text-ink-subtle hover:bg-card hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Primary topic input row */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            ref={topicInputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={500}
            placeholder={
              selectedChapterId
                ? "What topic did you just learn? (e.g. Multi-level page tables & TLB misses)"
                : "Add a subject and chapter above, then jot down each topic you study"
            }
            className="h-11 min-w-0 flex-1 rounded-xl border border-line-strong bg-paper/40 px-3.5 text-sm text-ink placeholder:text-ink-subtle transition focus:border-ink focus:bg-card focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting || !title.trim() || !selectedChapterId}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-ink px-5 text-sm font-medium text-paper transition hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            {submitting ? "Logging..." : "Log topic"}
          </button>
        </div>

        {/* Optional controls */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setShowNotes((prev) => !prev)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition",
              showNotes || notes.trim()
                ? "bg-linen font-medium text-ink"
                : "text-ink-subtle hover:bg-paper hover:text-ink-muted",
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            {notes.trim() ? "Note attached" : "Add note"}
          </button>

          <button
            type="button"
            onClick={() => setShowDate((prev) => !prev)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition",
              learnedDate !== today || showDate
                ? "bg-day0-soft font-medium text-day0"
                : "text-ink-subtle hover:bg-paper hover:text-ink-muted",
            )}
          >
            <Calendar className="h-3.5 w-3.5" />
            {learnedDate === today ? "Learned today" : `Learned ${formatCompactDate(learnedDate)}`}
          </button>

          {showDate && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="Learned date"
                value={learnedDate}
                onChange={(e) => {
                  if (e.target.value) setLearnedDate(e.target.value);
                }}
                className="h-7 rounded-lg border border-line-strong bg-card px-2 font-mono text-xs text-ink focus:border-ink focus:outline-none"
              />
              {learnedDate !== today && (
                <button
                  type="button"
                  onClick={() => setLearnedDate(today)}
                  className="text-xs text-ink-subtle underline underline-offset-2 hover:text-ink"
                >
                  Today
                </button>
              )}
            </div>
          )}
        </div>

        {showNotes && (
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={3000}
            placeholder="Optional reminder, textbook pages, formulas, or question prompts for revision..."
            className="w-full rounded-xl border border-line bg-paper/50 px-3.5 py-2 text-xs leading-relaxed text-ink placeholder:text-ink-subtle focus:border-ink focus:bg-card focus:outline-none"
          />
        )}
      </form>
    </section>
  );
}
