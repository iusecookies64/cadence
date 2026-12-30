"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Archive,
  Check,
  ChevronRight,
  Eclipse,
  Library,
  LockKeyhole,
  Orbit,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Sun,
  Trash2,
} from "lucide-react";
import type { ChapterStatus, SubjectColorKey } from "@/db/schema";
import type {
  ChapterTopicMiniDTO,
  LibraryChapterDTO,
  LibraryData,
  LibrarySubjectDTO,
} from "@/lib/queries";
import { getSubjectColor } from "@/lib/colors";
import { formatCompactDate } from "@/lib/schedule";
import { save, errorMessage } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import { useToast } from "./toast-provider";
import { ColorPicker, useObservatory } from "./launch";
import { labels, TopicEditor } from "./topic";
import { Constellation } from "./constellation";
import { Dialog } from "./dialog";

const statuses = {
  all: "All chapters",
  in_progress: "In progress",
  completed: "Completed",
  retired: "Retired",
};
const medals = [Sparkles, Orbit, Sun, Eclipse, Library];

type Panel =
  | { kind: "subject"; subject?: LibrarySubjectDTO }
  | { kind: "chapter"; subject: LibrarySubjectDTO; chapter?: LibraryChapterDTO };

function chapterStatus(c: LibraryChapterDTO) {
  if (c.isPendingMonthly) return "Ready to survey";
  if (c.isMonthlyEligible) return "In monthly rotation";
  if (c.status === "completed") return "Waiting on weekly reviews";
  return statuses[c.status];
}

export function LibraryView({ data }: { data: LibraryData }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<keyof typeof statuses>("all");
  const [panel, setPanel] = useState<Panel>();
  const { progress } = useObservatory();
  const q = search.trim().toLowerCase();
  const regions = data.subjects
    .map((subject) => {
      const matches = subject.name.toLowerCase().includes(q);
      const chapters = subject.chapters.filter(
        (c) =>
          (status === "all" || c.status === status) &&
          (matches ||
            c.name.toLowerCase().includes(q) ||
            c.topics.some((t) => t.title.toLowerCase().includes(q))),
      );
      return { subject, chapters, show: chapters.length > 0 || (status === "all" && matches) };
    })
    .filter((r) => r.show);
  const { stats } = data;

  return (
    <div className="space-y-5">
      <header className="station-head">
        <div className="station-heading">
          <span className="station-seal" aria-hidden="true">
            <Library size={27} strokeWidth={1.45} />
          </span>
          <div>
            <p className="atlas-label">
              {stats.subjectCount} subjects · {stats.chapterCount} chapters
            </p>
            <h1 className="page-title">Star Atlas</h1>
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => setPanel({ kind: "subject" })}>
          <Plus size={16} />
          New subject
        </button>
      </header>
      {!!stats.subjectCount && (
        <div className="flex flex-wrap gap-3">
          <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
            <Sparkles size={15} className="text-brass" />
            {stats.solidifiedTopics} of {stats.topicCount} topics solidified
            <span className="relative h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-line">
              <span
                className="absolute inset-y-0 left-0 bg-brass-bright"
                style={{ width: (100 * stats.solidifiedTopics) / (stats.topicCount || 1) + "%" }}
              />
            </span>
            {stats.monthlyReadyChapters} chapters in rotation
          </div>
          <label className="relative min-w-48 flex-1">
            <Search size={16} className="absolute top-3.5 left-3 text-ink-subtle" />
            <input
              type="search"
              className="field pl-10"
              placeholder="Find a subject, chapter or topic"
              aria-label="Search Atlas"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            className="field !w-auto"
            aria-label="Filter chapters"
            value={status}
            onChange={(e) => setStatus(e.target.value as keyof typeof statuses)}
          >
            {Object.entries(statuses).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </div>
      )}
      {!regions.length && (
        <div className="panel grid justify-items-center gap-3 rounded-2xl p-8 text-center">
          <div className="chapter-sky relative h-28 w-full max-w-sm rounded-lg">
            <Constellation topics={[]} />
          </div>
          <h2 className="font-display text-2xl">
            {stats.subjectCount ? "No matches" : "Map your first subject"}
          </h2>
          <p className="text-sm text-ink-muted">
            {stats.subjectCount
              ? "Try another search or filter."
              : "Each chapter forms a constellation as you revise its topics."}
          </p>
          {!stats.subjectCount && (
            <button className="btn" onClick={() => setPanel({ kind: "subject" })}>
              Add subject
            </button>
          )}
        </div>
      )}

      <div className="atlas-regions">
        {regions.map(({ subject, chapters }) => (
          <section
            className={cn(
              "row-span-2 grid min-w-0 grid-rows-subgrid gap-y-3",
              chapters.length > 2 ? "col-span-full" : chapters.length === 2 ? "region-pair" : "",
            )}
            key={subject.id}
          >
            <div className="@container flex min-w-0 items-center gap-2">
              <span
                className={cn(
                  "size-2.5 mx-1 shrink-0 rotate-45 ring-2 ring-brass-line ring-offset-2 ring-offset-card",
                  getSubjectColor(subject.color).dot,
                )}
              />
              <h2 className="min-w-0 flex-1 font-display text-[22px] leading-tight tracking-tight">
                {subject.name}
              </h2>
              <button
                className="icon-btn"
                aria-label={`Edit ${subject.name}`}
                onClick={() => setPanel({ kind: "subject", subject })}
              >
                <Pencil size={15} />
              </button>
              {chapters.length > 0 && (
                <button
                  className="btn min-h-9 shrink-0 px-2 text-xs text-brass"
                  aria-label={`Add chapter to ${subject.name}`}
                  title={`Add chapter to ${subject.name}`}
                  onClick={() => setPanel({ kind: "chapter", subject })}
                >
                  <Plus size={16} />
                  <span className="hidden @md:inline">Chapter</span>
                </button>
              )}
            </div>
            <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,250px),1fr))] gap-4">
              {chapters.map((c) => {
                const locked = c.isMonthlyEligible;
                return (
                  <button
                    key={c.id}
                    className={cn(
                      "panel group flex min-w-0 flex-col overflow-hidden rounded-2xl text-left transition hover:-translate-y-1 hover:border-brass",
                      locked && "locked-chart",
                    )}
                    onClick={() => setPanel({ kind: "chapter", subject, chapter: c })}
                  >
                    <div className="chapter-sky relative h-32 w-full p-2">
                      <Constellation topics={c.topics} locked={locked} />
                      {locked && (
                        <Star fill="currentColor" className="absolute top-3 right-3" size={14} />
                      )}
                    </div>
                    <div className="w-full space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-[22px] leading-tight">{c.name}</h3>
                        <ChevronRight size={16} className="shrink-0 text-ink-subtle" />
                      </div>
                      <div className="flex flex-wrap justify-between gap-2 text-xs text-ink-muted">
                        <span className={locked ? "text-brass" : ""}>{chapterStatus(c)}</span>
                        <span className="font-mono">
                          {c.solidifiedTopicCount}/{c.topics.length} solidified
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
              {!chapters.length && (
                <button
                  className="flex min-h-24 items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong text-sm text-ink-muted transition hover:border-brass hover:bg-card hover:text-brass"
                  aria-label={`Add your first chapter to ${subject.name}`}
                  onClick={() => setPanel({ kind: "chapter", subject })}
                >
                  <Plus size={16} className="text-brass" />
                  Add your first chapter
                </button>
              )}
            </div>
          </section>
        ))}
      </div>

      <section className="space-y-4 pt-3" id="achievements">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-3xl">Achievements</h2>
          <p className="text-sm text-brass">
            {progress.rank.name} · {progress.lumen} lumen
          </p>
        </div>
        <div className="panel grid grid-cols-2 gap-4 rounded-2xl p-5 sm:grid-cols-3 xl:grid-cols-5">
          {progress.achievements.map((a, i) => {
            const Icon = medals[i];
            return (
              <div key={a.name} className="flex flex-col items-center gap-2 py-2 text-center">
                <div
                  data-earned={a.earned}
                  className={cn(
                    "atlas-medal grid size-14 place-items-center rounded-full border border-double outline-1 outline-offset-4",
                    a.earned
                      ? "glow-brass border-brass bg-brass-soft text-brass outline-brass-line"
                      : "border-line-strong text-ink-subtle outline-line",
                  )}
                >
                  <Icon strokeWidth={1.4} />
                </div>
                <p className="mt-2 flex items-center gap-1 font-medium text-sm">
                  {a.earned ? (
                    <Check className="text-weekly" size={14} aria-label="Earned" />
                  ) : (
                    <LockKeyhole size={12} aria-label="Locked" />
                  )}
                  {a.name}
                </p>
                <p className="text-xs text-ink-muted">{a.detail}</p>
              </div>
            );
          })}
        </div>
      </section>
      {panel && <AtlasPanel panel={panel} close={() => setPanel(undefined)} />}
    </div>
  );
}

function AtlasPanel({ panel, close }: { panel: Panel; close: () => void }) {
  const subject = panel.subject;
  const isSubject = panel.kind === "subject";
  const chapter = !isSubject ? panel.chapter : undefined;
  const item = isSubject ? subject : chapter;
  const [name, setName] = useState(item?.name ?? "");
  const [color, setColor] = useState<SubjectColorKey>(subject?.color ?? "forest");
  const [notes, setNotes] = useState(chapter?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<ChapterTopicMiniDTO>();
  const { launch } = useObservatory();
  const { showToast } = useToast();
  const router = useRouter();
  const path = `/api/${panel.kind}s${item ? "/" + item.id : ""}`;
  async function update(action: "save" | "delete" | ChapterStatus) {
    if (busy) return;
    if (
      action === "delete" &&
      !window.confirm(
        `Delete “${item?.name}” and all its ${isSubject ? "chapters and " : ""}topics permanently?`,
      )
    )
      return;
    const fields = isSubject ? { name, color } : { name, notes, subjectId: subject?.id };
    setBusy(true);
    try {
      if (action === "delete") await save(path, undefined, "DELETE");
      else
        await save(path, action === "save" ? fields : { status: action }, item ? "PATCH" : "POST");
      showToast({
        message:
          action === "delete"
            ? "Deleted."
            : action === "completed"
              ? chapter?.remainingTopicCount
                ? "Chapter completed. Finish the remaining weekly reviews to enter rotation."
                : "Chapter ready for monthly rotation."
              : action === "retired"
                ? "Chapter retired."
                : action === "in_progress"
                  ? "Chapter reopened."
                  : isSubject
                    ? "Subject saved."
                    : "Chapter saved.",
      });
      close();
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Dialog
        kind="sheet"
        label={`${item ? "Edit" : "New"} ${panel.kind}`}
        close={close}
        busy={busy}
      >
        {chapter && (
          <div className="rounded-xl bg-paper p-4">
            <div className="chapter-sky relative mb-3 h-28 rounded-lg">
              <Constellation topics={chapter.topics} locked={chapter.isMonthlyEligible} />
            </div>
            <p className="text-sm font-medium">
              {subject?.name} · {chapterStatus(chapter)}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {chapter.solidifiedTopicCount} of {chapter.topics.length} solidified ·{" "}
              {chapter.monthlyReviewCount} monthly reviews
            </p>
            {chapter.completedDate && chapter.status !== "in_progress" && (
              <p className="mt-1 text-xs text-ink-muted">
                Completed {formatCompactDate(chapter.completedDate, true)}
              </p>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="text-day3">
            {error}
          </p>
        )}
        <form
          className="grid gap-4 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            update("save");
          }}
        >
          <label>
            {isSubject ? "Subject name" : "Chapter name"}
            <input
              data-focus={!item || undefined}
              value={name}
              required
              onChange={(e) => setName(e.target.value)}
              maxLength={isSubject ? 120 : 180}
              className="field mt-2"
            />
          </label>
          {isSubject ? (
            <ColorPicker value={color} change={setColor} />
          ) : (
            <label>
              Chapter notes
              <textarea
                className="field mt-2"
                value={notes}
                maxLength={2000}
                rows={3}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
          )}
          <div className="flex justify-between gap-3">
            <button className="btn btn-primary" disabled={busy || !name.trim()}>
              {item ? "Save changes" : `Create ${panel.kind}`}
            </button>
            {item && (
              <button
                type="button"
                className="btn text-day3"
                disabled={busy}
                onClick={() => update("delete")}
              >
                <Trash2 size={15} />
                Delete
              </button>
            )}
          </div>
        </form>
        {chapter && (
          <>
            <div className="flex flex-wrap gap-2 border-y border-line py-4">
              {chapter.status === "completed" ? (
                <>
                  <button className="btn" disabled={busy} onClick={() => update("in_progress")}>
                    Reopen
                  </button>
                  <button className="btn" disabled={busy} onClick={() => update("retired")}>
                    <Archive size={15} />
                    Retire
                  </button>
                </>
              ) : (
                <button
                  className="btn text-weekly"
                  disabled={busy}
                  onClick={() => update("completed")}
                >
                  <Check size={16} />
                  {chapter.status === "retired" ? "Restore" : "Mark completed"}
                </button>
              )}
            </div>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl">Topics</h3>
              {chapter.status !== "retired" && (
                <button
                  className="btn"
                  disabled={busy}
                  onClick={() => {
                    close();
                    launch(chapter.id);
                  }}
                >
                  <Plus size={15} />
                  Launch topic
                </button>
              )}
            </div>
            <ul className="divide-y divide-line">
              {chapter.topics.map((t) => (
                <li key={t.id}>
                  <button
                    className="flex w-full items-center gap-3 rounded-lg py-3 text-left hover:bg-paper"
                    onClick={() => setEditing(t)}
                  >
                    <Star
                      size={16}
                      fill={t.stage === "solidified" ? "currentColor" : "none"}
                      className="shrink-0 text-brass"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{t.title}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {labels[t.stage]} {t.stage === "weekly" && `${t.weeklyCompletedCount}/4`} ·
                        Learned {formatCompactDate(t.learnedDate)}
                        {t.nextDueDate && ` · Due ${formatCompactDate(t.nextDueDate)}`}
                      </p>
                      {t.notes && (
                        <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{t.notes}</p>
                      )}
                    </div>
                    <Pencil size={14} className="shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Dialog>
      {editing && (
        <TopicEditor topic={editing} close={() => setEditing(undefined)} onSaved={close} />
      )}
    </>
  );
}
