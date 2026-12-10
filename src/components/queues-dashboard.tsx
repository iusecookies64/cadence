"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Pencil,
  Repeat2,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type { DashboardData, QueueTopicDTO } from "@/lib/queries";
import { getSubjectColor } from "@/lib/colors";
import {
  WEEKLY_TARGET_REVIEWS,
  diffDays,
  formatCompactDate,
  formatHeadlineDate,
  formatRelativeDue,
  formatShortDate,
} from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { QuickLogBar } from "./quick-log-bar";
import { useToast } from "./toast-provider";

type QueueFilter = "all" | "day0" | "day3" | "weekly";

interface QueueTone {
  key: "day0" | "day3" | "weekly";
  title: string;
  subtitle: string;
  dot: string;
  pill: string;
  checkHover: string;
  ringActive: string;
  emptyText: string;
}

const QUEUE_META: Record<"day0" | "day3" | "weekly", QueueTone> = {
  day0: {
    key: "day0",
    title: "Same-Day Queue",
    subtitle: "End-of-day first pass · stays until checked off",
    dot: "bg-day0",
    pill: "border-day0-line bg-day0-soft text-day0",
    checkHover: "hover:border-day0 hover:bg-day0-soft",
    ringActive: "border-day0 bg-day0 text-white",
    emptyText: "Nothing waiting for today’s first pass.",
  },
  day3: {
    key: "day3",
    title: "3-Day Queue",
    subtitle: "Enters 3 days after learning · new items append at the back",
    dot: "bg-day3",
    pill: "border-day3-line bg-day3-soft text-day3",
    checkHover: "hover:border-day3 hover:bg-day3-soft",
    ringActive: "border-day3 bg-day3 text-white",
    emptyText: "3-day queue is clear.",
  },
  weekly: {
    key: "weekly",
    title: "Sunday Queue",
    subtitle: "4 completed Sunday passes to solidify · FIFO order",
    dot: "bg-weekly",
    pill: "border-weekly-line bg-weekly-soft text-weekly",
    checkHover: "hover:border-weekly hover:bg-weekly-soft",
    ringActive: "border-weekly bg-weekly text-white",
    emptyText: "No pending Sunday revisions.",
  },
};

export function QueuesDashboard({ data }: { data: DashboardData }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [, startTransition] = useTransition();

  const [filter, setFilter] = useState<QueueFilter>("all");
  const [completingIds, setCompletingIds] = useState<Set<string>>(new Set());
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());
  const [openUpcoming, setOpenUpcoming] = useState<Record<string, boolean>>({});
  const [editingTopic, setEditingTopic] = useState<QueueTopicDTO | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const refresh = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  const handleCompleteTopic = async (topic: QueueTopicDTO) => {
    if (completingIds.has(topic.id)) return;
    setCompletingIds((prev) => new Set(prev).add(topic.id));

    try {
      const res = await fetch(`/api/topics/${topic.id}/review`, { method: "POST" });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCompletingIds((prev) => {
          const next = new Set(prev);
          next.delete(topic.id);
          return next;
        });
        showToast({ message: payload.error || "Could not complete revision.", tone: "error" });
        return;
      }

      const reviewLogId: string | undefined = payload.reviewLogId;
      showToast({
        message: payload.summary || "Marked as revised.",
        onUndo: reviewLogId
          ? async () => {
              const undoRes = await fetch(`/api/reviews/${reviewLogId}/undo`, { method: "POST" });
              if (!undoRes.ok) {
                showToast({ message: "Could not undo revision.", tone: "error" });
                return;
              }
              setCompletingIds((prev) => {
                const next = new Set(prev);
                next.delete(topic.id);
                return next;
              });
              showToast({ message: "Revision undone." });
              refresh();
            }
          : undefined,
      });

      refresh();
      setTimeout(() => {
        setCompletingIds((prev) => {
          const next = new Set(prev);
          next.delete(topic.id);
          return next;
        });
      }, 900);
    } catch {
      setCompletingIds((prev) => {
        const next = new Set(prev);
        next.delete(topic.id);
        return next;
      });
      showToast({ message: "Network error while saving revision.", tone: "error" });
    }
  };

  const startEdit = (topic: QueueTopicDTO) => {
    setEditingTopic(topic);
    setEditTitle(topic.title);
    setEditNotes(topic.notes ?? "");
  };

  const saveEdit = async () => {
    if (!editingTopic || !editTitle.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/topics/${editingTopic.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editTitle.trim(), notes: editNotes.trim() || null }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: payload.error || "Could not update topic.", tone: "error" });
        return;
      }
      setEditingTopic(null);
      showToast({ message: "Topic updated." });
      refresh();
    } finally {
      setSavingEdit(false);
    }
  };

  const resetTopic = async (topic: QueueTopicDTO) => {
    const res = await fetch(`/api/topics/${topic.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    if (!res.ok) {
      showToast({ message: "Could not reset topic.", tone: "error" });
      return;
    }
    showToast({ message: `Returned "${topic.title}" to the Same-Day queue.` });
    refresh();
  };

  const deleteTopic = async (topic: QueueTopicDTO) => {
    const res = await fetch(`/api/topics/${topic.id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast({ message: "Could not delete topic.", tone: "error" });
      return;
    }
    showToast({ message: `Deleted "${topic.title}".` });
    refresh();
  };

  const toggleNote = (id: string) => {
    setExpandedNotes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const queueSections: Array<{
    meta: QueueTone;
    pending: QueueTopicDTO[];
    upcoming: QueueTopicDTO[];
  }> = [
    {
      meta: QUEUE_META.day0,
      pending: data.queues.day0Pending.filter((t) => !completingIds.has(t.id)),
      upcoming: data.queues.day0Upcoming,
    },
    {
      meta: QUEUE_META.day3,
      pending: data.queues.day3Pending.filter((t) => !completingIds.has(t.id)),
      upcoming: data.queues.day3Upcoming,
    },
    {
      meta: QUEUE_META.weekly,
      pending: data.queues.weeklyPending.filter((t) => !completingIds.has(t.id)),
      upcoming: data.queues.weeklyUpcoming,
    },
  ];

  const visibleSections =
    filter === "all" ? queueSections : queueSections.filter((s) => s.meta.key === filter);

  const daysUntilMonthly = data.nextMonthlyCycle
    ? diffDays(data.today, data.nextMonthlyCycle.cycleDate)
    : null;

  return (
    <div className="space-y-7">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-subtle">
              Revision desk
            </span>
            {data.isSunday && (
              <span className="rounded-full border border-weekly-line bg-weekly-soft px-2.5 py-0.5 text-[11px] font-medium text-weekly">
                Weekly Sunday
              </span>
            )}
            {data.isMonthlySundayToday && (
              <span className="rounded-full border border-monthly-line bg-monthly-soft px-2.5 py-0.5 text-[11px] font-medium text-monthly">
                Monthly Sunday
              </span>
            )}
          </div>
          <h1 className="font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            {formatHeadlineDate(data.today)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
          <span>
            <strong className="tabular-nums font-medium text-ink">{data.counts.loggedToday}</strong>{" "}
            logged today
          </span>
          <span className="text-line-strong">·</span>
          <span>
            <strong className="tabular-nums font-medium text-ink">
              {data.counts.completedToday}
            </strong>{" "}
            revised today
          </span>
          <span className="text-line-strong">·</span>
          <span>
            <strong className="tabular-nums font-medium text-ink">
              {data.counts.solidifiedTotal}
            </strong>{" "}
            solidified
          </span>
        </div>
      </header>

      {/* Quick Log Strip */}
      <QuickLogBar
        today={data.today}
        subjects={data.subjects}
        chapters={data.chapters}
        onDataChanged={refresh}
      />

      {/* Queue Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {queueSections.map(({ meta, pending }) => {
          const active = filter === meta.key;
          return (
            <button
              key={meta.key}
              type="button"
              onClick={() => setFilter((prev) => (prev === meta.key ? "all" : meta.key))}
              className={cn(
                "group rounded-2xl border p-4 text-left transition",
                active
                  ? "border-ink bg-card shadow-xs ring-1 ring-ink/10"
                  : "border-line bg-card/85 hover:border-line-strong hover:bg-card",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                  <span className={cn("h-2 w-2 rounded-full", meta.dot)} />
                  {meta.title.replace(" Queue", "")}
                </span>
                <span className="text-[10px] font-medium uppercase tracking-wider text-ink-subtle opacity-0 transition group-hover:opacity-100">
                  {active ? "Show all" : "Focus"}
                </span>
              </div>
              <div className="tabular-nums mt-2 font-mono text-2xl font-medium tracking-tight text-ink">
                {pending.length}
              </div>
              <p className="mt-0.5 text-[11px] text-ink-subtle">
                {pending.length === 1 ? "topic waiting" : "topics waiting"}
              </p>
            </button>
          );
        })}

        <Link
          href="/monthly"
          className="group rounded-2xl border border-monthly-line/90 bg-monthly-soft/55 p-4 text-left transition hover:border-monthly/45 hover:bg-monthly-soft/85"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-medium text-monthly">
              <span className="h-2 w-2 rounded-full bg-monthly" />
              Monthly
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-monthly/70 transition group-hover:translate-x-0.5 group-hover:text-monthly" />
          </div>
          <div className="tabular-nums mt-2 font-mono text-2xl font-medium tracking-tight text-ink">
            {data.counts.monthlyPending}
          </div>
          <p className="mt-0.5 text-[11px] text-monthly/85">
            {data.counts.monthlyPending > 0
              ? `chapter${data.counts.monthlyPending === 1 ? "" : "s"} in active batch`
              : data.counts.monthlyWaiting > 0
                ? `${data.counts.monthlyPool} ready · ${data.counts.monthlyWaiting} finishing weekly`
                : `${data.counts.monthlyPool} in rotation pool`}
          </p>
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Filter revision queues"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-linen/80 p-1"
        >
          {(
            [
              { id: "all", label: "All topic queues", count: queueSections.reduce((a, b) => a + b.pending.length, 0) },
              { id: "day0", label: "Same-Day", count: queueSections[0].pending.length },
              { id: "day3", label: "3-Day", count: queueSections[1].pending.length },
              { id: "weekly", label: "Sunday", count: queueSections[2].pending.length },
            ] as const
          ).map((tab) => {
            const selected = filter === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                  selected ? "bg-card text-ink shadow-xs" : "text-ink-muted hover:text-ink",
                )}
              >
                {tab.label}
                <span className="tabular-nums font-mono text-[11px] text-ink-subtle">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-ink-subtle">
          Ordered oldest first (FIFO) · nothing leaves until checked off
        </p>
      </div>

      {/* Separate FIFO Queue Cards */}
      <div className="space-y-4">
        {visibleSections.map(({ meta, pending, upcoming }) => {
          const isUpcomingOpen = Boolean(openUpcoming[meta.key]);
          const nextArrival = upcoming[0]?.nextDueDate ?? null;

          return (
            <section
              key={meta.key}
              aria-label={meta.title}
              className="overflow-hidden rounded-2xl border border-line bg-card shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/80 px-5 py-3.5">
                <div className="flex items-start gap-3">
                  <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", meta.dot)} />
                  <div>
                    <h2 className="text-sm font-semibold text-ink">{meta.title}</h2>
                    <p className="text-xs text-ink-subtle">{meta.subtitle}</p>
                  </div>
                </div>

                <span
                  className={cn(
                    "tabular-nums rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium",
                    pending.length > 0 ? meta.pill : "border-line bg-paper text-ink-subtle",
                  )}
                >
                  {pending.length} pending
                </span>
              </div>

              {pending.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-5 text-xs text-ink-subtle">
                  <span>{meta.emptyText}</span>
                  {nextArrival && (
                    <span className="font-mono text-[11px]">
                      Next enters {formatShortDate(nextArrival)}
                    </span>
                  )}
                </div>
              ) : (
                <ul className="divide-y divide-line/70">
                  {pending.map((topic, index) => {
                    const color = getSubjectColor(topic.subjectColor);
                    const due = topic.nextDueDate
                      ? formatRelativeDue(topic.nextDueDate, data.today)
                      : null;
                    const isEditing = editingTopic?.id === topic.id;
                    const noteExpanded = expandedNotes.has(topic.id);

                    return (
                      <li
                        key={topic.id}
                        className="group flex items-start gap-3 px-4 py-3.5 transition hover:bg-paper/55 sm:px-5"
                      >
                        <button
                          type="button"
                          onClick={() => handleCompleteTopic(topic)}
                          aria-label={`Mark "${topic.title}" revised`}
                          title="Mark revised"
                          className={cn(
                            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-strong bg-card text-transparent transition",
                            meta.checkHover,
                          )}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[2.5] group-hover:text-ink/35" />
                        </button>

                        <span className="tabular-nums mt-0.5 w-6 shrink-0 font-mono text-[11px] text-ink-subtle/80">
                          {String(index + 1).padStart(2, "0")}
                        </span>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          {isEditing ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                autoFocus
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") saveEdit();
                                  if (e.key === "Escape") setEditingTopic(null);
                                }}
                                className="w-full rounded-lg border border-line-strong bg-card px-3 py-1.5 text-sm text-ink focus:border-ink focus:outline-none"
                              />
                              <textarea
                                rows={2}
                                value={editNotes}
                                onChange={(e) => setEditNotes(e.target.value)}
                                placeholder="Optional note..."
                                className="w-full rounded-lg border border-line bg-paper/50 px-3 py-1.5 text-xs text-ink focus:border-ink focus:outline-none"
                              />
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={savingEdit || !editTitle.trim()}
                                  onClick={saveEdit}
                                  className="inline-flex items-center gap-1 rounded-lg bg-ink px-3 py-1 text-xs font-medium text-paper disabled:opacity-50"
                                >
                                  <Check className="h-3 w-3" />
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingTopic(null)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs text-ink-muted hover:text-ink"
                                >
                                  <X className="h-3 w-3" />
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <p className="text-sm font-medium leading-snug text-ink">
                                  {topic.title}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                                  <span className={cn("h-1.5 w-1.5 rounded-full", color.dot)} />
                                  <span className="font-medium">{topic.subjectName}</span>
                                  <span className="text-ink-subtle">/</span>
                                  <span className="text-ink-subtle">{topic.chapterName}</span>
                                </span>

                                {due && (
                                  <span
                                    className={cn(
                                      "font-mono text-[11px]",
                                      due.overdue ? "font-medium text-day3" : "text-ink-subtle",
                                    )}
                                  >
                                    {due.text}
                                  </span>
                                )}

                                {meta.key === "weekly" && (
                                  <span
                                    className="inline-flex items-center gap-1.5 font-mono text-[11px] text-weekly"
                                    title={`Sunday pass ${topic.weeklyCompletedCount + 1} of ${WEEKLY_TARGET_REVIEWS}`}
                                  >
                                    <span className="flex items-center gap-0.5">
                                      {Array.from({ length: WEEKLY_TARGET_REVIEWS }).map((_, i) => (
                                        <span
                                          key={i}
                                          className={cn(
                                            "h-1.5 w-1.5 rounded-full",
                                            i < topic.weeklyCompletedCount
                                              ? "bg-weekly"
                                              : i === topic.weeklyCompletedCount
                                                ? "border border-weekly bg-weekly-soft"
                                                : "bg-line-strong",
                                          )}
                                        />
                                      ))}
                                    </span>
                                    {topic.weeklyCompletedCount + 1}/{WEEKLY_TARGET_REVIEWS}
                                  </span>
                                )}

                                {topic.notes && (
                                  <button
                                    type="button"
                                    onClick={() => toggleNote(topic.id)}
                                    className="text-[11px] text-ink-subtle underline decoration-line-strong underline-offset-2 hover:text-ink"
                                  >
                                    {noteExpanded ? "Hide note" : "Note"}
                                  </button>
                                )}
                              </div>

                              {topic.notes && noteExpanded && (
                                <p className="mt-1.5 whitespace-pre-wrap rounded-xl border border-line bg-paper/75 px-3 py-2 text-xs leading-relaxed text-ink-muted">
                                  {topic.notes}
                                </p>
                              )}
                            </>
                          )}
                        </div>

                        {!isEditing && (
                          <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => startEdit(topic)}
                              title="Edit topic"
                              aria-label={`Edit "${topic.title}"`}
                              className="rounded-lg p-1.5 text-ink-subtle transition hover:bg-linen hover:text-ink"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {meta.key !== "day0" && (
                              <button
                                type="button"
                                onClick={() => resetTopic(topic)}
                                title="Restart in Same-Day queue"
                                aria-label={`Restart "${topic.title}" in Same-Day queue`}
                                className="rounded-lg p-1.5 text-ink-subtle transition hover:bg-linen hover:text-ink"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteTopic(topic)}
                              title="Delete topic"
                              aria-label={`Delete "${topic.title}"`}
                              className="rounded-lg p-1.5 text-ink-subtle transition hover:bg-day3-soft hover:text-day3"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Upcoming footer */}
              {upcoming.length > 0 && (
                <div className="border-t border-line/70 bg-paper/45">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenUpcoming((prev) => ({ ...prev, [meta.key]: !prev[meta.key] }))
                    }
                    className="flex w-full items-center justify-between px-5 py-2.5 text-left text-xs text-ink-muted transition hover:text-ink"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {isUpcomingOpen ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      Scheduled ahead ({upcoming.length})
                    </span>
                    {upcoming[0]?.nextDueDate && (
                      <span className="font-mono text-[11px] text-ink-subtle">
                        Next: {formatCompactDate(upcoming[0].nextDueDate)}
                      </span>
                    )}
                  </button>

                  {isUpcomingOpen && (
                    <ul className="divide-y divide-line/50 border-t border-line/60 px-5">
                      {upcoming.slice(0, 12).map((item) => {
                        const color = getSubjectColor(item.subjectColor);
                        return (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-3 py-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", color.dot)} />
                              <span className="truncate text-ink-muted">{item.title}</span>
                              <span className="hidden shrink-0 text-ink-subtle sm:inline">
                                · {item.chapterName}
                              </span>
                            </div>
                            <span className="tabular-nums shrink-0 font-mono text-[11px] text-ink-subtle">
                              {item.nextDueDate ? formatShortDate(item.nextDueDate) : "—"}
                            </span>
                          </li>
                        );
                      })}
                      {upcoming.length > 12 && (
                        <li className="py-2 text-[11px] text-ink-subtle">
                          +{upcoming.length - 12} more scheduled — view full breakdown in{" "}
                          <Link href="/schedule" className="underline underline-offset-2">
                            Schedule
                          </Link>
                          .
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Separate Monthly Chapters Banner */}
      <aside className="flex flex-col justify-between gap-4 rounded-2xl border border-monthly-line bg-monthly-soft/50 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-monthly-solid text-white">
            <Repeat2 className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-ink">
              Monthly Chapter Rotation (separate queue)
            </h2>
            <p className="text-xs leading-relaxed text-ink-muted">
              {data.counts.monthlyPending > 0 ? (
                <>
                  You have{" "}
                  <strong className="font-semibold text-monthly">
                    {data.counts.monthlyPending} completed chapter
                    {data.counts.monthlyPending === 1 ? "" : "s"}
                  </strong>{" "}
                  waiting for full-chapter review.
                </>
              ) : data.nextMonthlyCycle ? (
                <>
                  Next drop for <strong>{data.nextMonthlyCycle.label}</strong> is{" "}
                  <strong>{formatShortDate(data.nextMonthlyCycle.cycleDate, true)}</strong>
                  {daysUntilMonthly !== null && daysUntilMonthly > 0
                    ? ` (in ${daysUntilMonthly} day${daysUntilMonthly === 1 ? "" : "s"})`
                    : ""}
                  {" · "}
                  up to {data.monthlyBatchSize} chapters in FIFO order ({data.counts.monthlyPool}{" "}
                  ready
                  {data.counts.monthlyWaiting > 0
                    ? `, ${data.counts.monthlyWaiting} finishing weekly`
                    : ""}
                  ).
                </>
              ) : (
                <>Mark chapters completed in Library to enter strict FIFO monthly rotation.</>
              )}
            </p>
          </div>
        </div>
        <Link
          href="/monthly"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-monthly-solid px-4 py-2.5 text-xs font-medium text-white transition hover:bg-monthly-solid-hover"
        >
          Open monthly queue
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </aside>
    </div>
  );
}
