"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Telescope,
  Check,
  ChevronDown,
  ChevronRight,
  FastForward,
  RotateCcw,
  Settings,
} from "lucide-react";
import type { MonthlyPageData, MonthlyPendingItemDTO } from "@/lib/queries";
import { getSubjectColor } from "@/lib/colors";
import { diffDays, formatCompactDate, formatShortDate, formatTimestampDate } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { useToast } from "./toast-provider";

import { Dialog } from "./dialog";
import { Constellation } from "./constellation";
import { SkyPlate, StarPattern } from "./sky-plate";
import { useSound } from "./sound-provider";
import { useReducedMotion } from "motion/react";
import { errorMessage, save, undoReview } from "@/lib/client-api";
import { lumenFor } from "@/lib/progress";

const STAGE_LABEL: Record<string, string> = {
  day0: "Same-day",
  day3: "3-day",
  weekly: "Sunday",
  solidified: "Solidified",
};

export function MonthlyView({ data }: { data: MonthlyPageData }) {
  const router = useRouter();
  const { showToast } = useToast();
  const { play } = useSound();
  const reduced = useReducedMotion();
  const [refreshing, startTransition] = useTransition();

  const [expandedPending, setExpandedPending] = useState<Set<string>>(
    () => new Set(data.pendingItems.slice(0, 1).map((item) => item.queueItemId)),
  );
  const [expandedPool, setExpandedPool] = useState<Set<string>>(new Set());
  const [expandedWaiting, setExpandedWaiting] = useState<Set<string>>(new Set());
  const [showRetired, setShowRetired] = useState(false);
  const [focusing, setFocusing] = useState("");
  const [pullError, setPullError] = useState("");
  const [confirmPullOpen, setConfirmPullOpen] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [busyChapterId, setBusyChapterId] = useState<string | null>(null);

  const refresh = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  const nextCycle = data.upcomingCycles[0] ?? null;
  const daysUntilNext = nextCycle ? diffDays(data.today, nextCycle.cycleDate) : null;
  const visiblePending = data.pendingItems;

  const toggleSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleMarkRevised = async (item: MonthlyPendingItemDTO) => {
    if (focusing || refreshing) return;
    setFocusing(item.queueItemId);
    try {
      const [review] = await Promise.all([
        save<{ reviewLogId: string }>(`/api/monthly/items/${item.queueItemId}/review`),
        new Promise((resolve) => setTimeout(resolve, reduced ? 0 : 780)),
      ]);
      play("revise-monthly");
      if (visiblePending.length === 1) play("cadence");
      showToast({
        message: `${item.chapterName} surveyed · +${lumenFor("monthly")} lumen`,
        onUndo: async () => {
          try {
            await undoReview(review.reviewLogId);
            showToast({ message: "Monthly revision undone." });
            refresh();
          } catch (err) {
            showToast({ message: errorMessage(err), tone: "error" });
          }
        },
      });
      startTransition(() => {
        setFocusing("");
        router.refresh();
      });
    } catch (err) {
      setFocusing("");
      showToast({ message: errorMessage(err), tone: "error" });
    }
  };

  const handlePullEarly = async () => {
    if (pulling || !data.rotationPool.length) return;
    setPulling(true);
    setPullError("");
    try {
      const { summary } = await save<{ summary: string }>("/api/monthly/pull");
      setConfirmPullOpen(false);
      play("launch");
      showToast({ message: summary });
      refresh();
    } catch (err) {
      setPullError(errorMessage(err));
    } finally {
      setPulling(false);
    }
  };

  const updateChapterStatus = async (
    chapterId: string,
    status: "in_progress" | "completed" | "retired",
    message: string,
  ) => {
    setBusyChapterId(chapterId);
    try {
      const res = await fetch(`/api/chapters/${chapterId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: payload.error || "Could not update chapter.", tone: "error" });
        return;
      }
      showToast({ message });
      refresh();
    } catch (err) {
      showToast({ message: errorMessage(err), tone: "error" });
    } finally {
      setBusyChapterId(null);
    }
  };

  const pullCount = Math.min(data.monthlyBatchSize, data.rotationPool.length);
  const nextBatchPreview = data.rotationPool.slice(0, pullCount);

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="atlas-label !text-monthly">Monthly chapter rotation</p>
          <h1 className="page-title">Survey Night</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/settings"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-card px-3 text-xs font-medium text-ink-muted transition hover:border-line-strong hover:text-ink"
          >
            <Settings className="h-3.5 w-3.5" />
            Batch size · {data.monthlyBatchSize}
          </Link>
          {nextCycle && data.rotationPool.length > 0 && (
            <div className="group/pull relative">
              <button
                type="button"
                aria-describedby="pull-batch-tooltip"
                onClick={() => {
                  setPullError("");
                  setConfirmPullOpen(true);
                }}
                disabled={pulling || refreshing || !!focusing}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-monthly-solid px-3.5 text-xs font-medium text-white transition hover:bg-monthly-solid-hover disabled:opacity-55"
              >
                <FastForward className="h-3.5 w-3.5" />
                {pulling ? "Pulling..." : `Pull ${nextCycle.shortLabel} (${pullCount})`}
              </button>
              <div
                id="pull-batch-tooltip"
                role="tooltip"
                className="pointer-events-none invisible absolute top-full right-0 z-20 mt-2 w-56 rounded-xl border border-popover-line bg-popover px-3 py-2 text-[11px] leading-relaxed text-popover-ink opacity-0 shadow-lg shadow-black/25 transition duration-150 group-focus-within/pull:visible group-focus-within/pull:opacity-100 group-hover/pull:visible group-hover/pull:opacity-100 sm:right-0 sm:left-auto"
              >
                Start the {nextCycle.label} batch early instead of waiting for{" "}
                {formatShortDate(nextCycle.cycleDate, true)}. It won&apos;t drop a duplicate on that
                Sunday.
              </div>
            </div>
          )}
        </div>
      </header>

      {nextCycle && (
        <section className="survey-sky relative isolate overflow-hidden rounded-3xl bg-[#121830] p-6 text-[#fbf5e8] sm:p-9">
          <StarPattern />
          <div className="absolute top-1/2 -right-24 aspect-square w-[310px] -translate-y-1/2 opacity-40 sm:-right-14 sm:w-[470px] sm:opacity-100">
            <SkyPlate decorative />
          </div>
          <div className="relative max-w-[68%] sm:max-w-[58%] space-y-3">
            <p className="atlas-label flex items-center gap-2 !text-[#e9c883]">
              <Telescope size={16} />
              Next Monthly Sunday
            </p>
            <h2 className="font-display text-[30px] leading-none sm:text-5xl">
              {daysUntilNext === 0
                ? "Today"
                : daysUntilNext === 1
                  ? "Tomorrow"
                  : daysUntilNext + " days to go"}
            </h2>
            <p className="text-sm text-[#e0ddeb]">
              {formatShortDate(nextCycle.cycleDate, true)} · {pullCount} of {data.monthlyBatchSize}{" "}
              slots filled
            </p>
          </div>
        </section>
      )}

      {/* Active Monthly Queue */}
      <section className="panel overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/80 px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-monthly" />
            <div>
              <h2 className="font-display text-2xl text-ink">Chapters to survey</h2>
              <p className="text-xs text-ink-subtle">
                Review the whole chapter for 15 lumen. Unfinished chapters stay at the front.
              </p>
            </div>
          </div>
          <span
            className={cn(
              "tabular-nums rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium",
              visiblePending.length > 0
                ? "border-monthly-line bg-monthly-soft text-monthly"
                : "border-line bg-paper text-ink-subtle",
            )}
          >
            {visiblePending.length} pending
          </span>
        </div>

        {visiblePending.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm font-medium text-ink">Active monthly queue is clear.</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-subtle">
              {data.rotationPool.length > 0 && nextCycle
                ? `${Math.min(data.monthlyBatchSize, data.rotationPool.length)} chapter${
                    Math.min(data.monthlyBatchSize, data.rotationPool.length) === 1 ? "" : "s"
                  } will automatically queue on ${formatShortDate(nextCycle.cycleDate, true)}, or you can pull the next batch early above.`
                : data.waitingChapters.length > 0
                  ? `${data.waitingChapters.length} completed chapter${
                      data.waitingChapters.length === 1 ? " is" : "s are"
                    } still finishing weekly topic revisions before entering the monthly rotation pool.`
                  : "Mark finished chapters as completed in your Star Atlas to start filling the monthly rotation queue."}
            </p>
            {data.rotationPool.length === 0 && (
              <Link
                href={data.waitingChapters.length > 0 ? "/" : "/library"}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-paper px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-linen"
              >
                <BookOpen className="h-3.5 w-3.5" />
                {data.waitingChapters.length > 0 ? "Open Orrery" : "Open Star Atlas"}
              </Link>
            )}
          </div>
        ) : (
          <ul className="grid items-start gap-4 p-4 lg:grid-cols-2">
            {visiblePending.map((item, idx) => {
              const expanded = expandedPending.has(item.queueItemId);
              const color = getSubjectColor(item.subjectColor);
              const overdue = item.cycleDate < data.today;

              return (
                <li
                  key={item.queueItemId}
                  style={{ animationDelay: Math.min(idx, 8) * 65 + "ms" }}
                  className="survey-card overflow-hidden rounded-2xl border border-monthly-line bg-card"
                >
                  <div
                    className={cn(
                      "survey-focus relative h-28 overflow-hidden bg-monthly-soft text-monthly",
                      focusing === item.queueItemId && "is-focusing",
                    )}
                  >
                    <Constellation topics={item.topics} locked />
                  </div>
                  <div className="p-4">
                    <div className="flex flex-col gap-3">
                      <button
                        type="button"
                        onClick={() => toggleSet(setExpandedPending, item.queueItemId)}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      >
                        <span className="tabular-nums mt-0.5 w-6 shrink-0 font-mono text-xs text-ink-subtle">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-ink">{item.chapterName}</span>
                            {expanded ? (
                              <ChevronDown className="h-4 w-4 shrink-0 text-ink-subtle" />
                            ) : (
                              <ChevronRight className="h-4 w-4 shrink-0 text-ink-subtle" />
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-ink-muted">
                              <span className={cn("h-1.5 w-1.5 rounded-full", color.dot)} />
                              {item.subjectName}
                            </span>
                            <span
                              className={cn(
                                "font-mono text-[11px]",
                                overdue ? "font-medium text-day3" : "text-monthly",
                              )}
                            >
                              {item.cycleKey} batch · {formatCompactDate(item.cycleDate, true)}
                            </span>
                            <span className="text-ink-subtle">
                              {item.topics.length} topic{item.topics.length === 1 ? "" : "s"}
                            </span>
                            <span className="text-ink-subtle">
                              {item.monthlyReviewCount === 0
                                ? "First monthly pass"
                                : `Revised ${item.monthlyReviewCount}×`}
                            </span>
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={!!focusing || refreshing}
                        onClick={() => handleMarkRevised(item)}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-monthly-solid px-3.5 py-2 text-xs font-medium text-white transition hover:bg-monthly-solid-hover"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {focusing === item.queueItemId ? "Focusing…" : "Mark revised"}
                      </button>
                    </div>

                    {expanded && (
                      <div className="mt-3 ml-0 space-y-2.5 rounded-xl border border-line bg-paper/60 p-3.5 sm:ml-9">
                        {item.chapterNotes && (
                          <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink-muted">
                            {item.chapterNotes}
                          </p>
                        )}
                        {item.topics.length === 0 ? (
                          <p className="text-xs text-ink-subtle">
                            No individual topics logged inside this chapter yet.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
                              Topics to revisit ({item.topics.length})
                            </p>
                            <ul className="space-y-1">
                              {item.topics.map((topic) => (
                                <li
                                  key={topic.id}
                                  className="flex flex-wrap items-baseline justify-between gap-2 text-xs"
                                >
                                  <span className="text-ink">
                                    <span className="mr-2 text-ink-subtle">•</span>
                                    {topic.title}
                                  </span>
                                  <span className="font-mono text-[10px] text-ink-subtle">
                                    {STAGE_LABEL[topic.stage] ?? topic.stage}
                                    {topic.stage === "weekly" ? ` ${topic.weeklyCompletedCount}/4` : ""}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* FIFO Rotation Pool */}
      <section className="panel overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/80 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl text-ink">Observation queue</h2>
            <p className="text-xs text-ink-subtle">
              Newly eligible chapters go first. Then come those you reviewed longest ago.
            </p>
          </div>
          <span className="tabular-nums font-mono text-xs text-ink-subtle">
            {data.rotationPool.length} chapter{data.rotationPool.length === 1 ? "" : "s"} waiting
          </span>
        </div>

        {data.rotationPool.length === 0 ? (
          <div className="px-5 py-6 text-xs text-ink-subtle">
            {visiblePending.length > 0
              ? "Every eligible chapter is currently in your active survey above."
              : data.waitingChapters.length > 0
                ? "No chapters are ready for monthly rotation yet — the completed chapters below are still finishing their weekly topic revisions."
                : "No completed chapters in rotation yet."}
          </div>
        ) : (
          <ul className="divide-y divide-line/70">
            {data.rotationPool.map((chapter) => {
              const color = getSubjectColor(chapter.subjectColor);
              const expanded = expandedPool.has(chapter.chapterId);
              const isNextBatch = chapter.queueRank <= data.monthlyBatchSize;
              const isBusy = busyChapterId === chapter.chapterId;

              return (
                <li key={chapter.chapterId} className="px-4 py-3.5 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleSet(setExpandedPool, chapter.chapterId)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      <span
                        className={cn(
                          "tabular-nums mt-0.5 w-6 shrink-0 font-mono text-xs",
                          isNextBatch ? "font-semibold text-monthly" : "text-ink-subtle",
                        )}
                      >
                        {String(chapter.queueRank).padStart(2, "0")}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-ink">{chapter.chapterName}</span>
                          {chapter.projectedCycle && (
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 font-mono text-[10px]",
                                isNextBatch
                                  ? "border-monthly-line bg-monthly-soft text-monthly"
                                  : "border-line bg-paper text-ink-subtle",
                              )}
                            >
                              {isNextBatch ? "Next · " : ""}
                              {formatCompactDate(chapter.projectedCycle.cycleDate)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-ink-subtle">
                          <span className="inline-flex items-center gap-1.5 text-ink-muted">
                            <span className={cn("h-1.5 w-1.5 rounded-full", color.dot)} />
                            {chapter.subjectName}
                          </span>
                          <span>
                            {chapter.topics.length} topic{chapter.topics.length === 1 ? "" : "s"}
                          </span>
                          {chapter.completedDate && (
                            <span>Finished {formatCompactDate(chapter.completedDate, true)}</span>
                          )}
                          {chapter.readyDate && chapter.readyDate !== chapter.completedDate && (
                            <span>Ready {formatCompactDate(chapter.readyDate, true)}</span>
                          )}
                          <span>
                            {chapter.lastMonthlyReviewedAt
                              ? `Last revised ${formatTimestampDate(chapter.lastMonthlyReviewedAt, data.timezone)} (${chapter.monthlyReviewCount}×)`
                              : "Never monthly-revised"}
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          updateChapterStatus(
                            chapter.chapterId,
                            "in_progress",
                            `Moved "${chapter.chapterName}" back to in progress.`,
                          )
                        }
                        title="Reopen as in progress"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-ink-subtle transition hover:bg-linen hover:text-ink disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reopen
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          updateChapterStatus(
                            chapter.chapterId,
                            "retired",
                            `Retired "${chapter.chapterName}" from monthly rotation.`,
                          )
                        }
                        title="Pause/retire from monthly rotation"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-ink-subtle transition hover:bg-linen hover:text-ink disabled:opacity-50"
                      >
                        <Archive className="h-3 w-3" />
                        Retire
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-2.5 ml-9 rounded-xl border border-line bg-paper/55 px-3.5 py-2.5">
                      {chapter.topics.length === 0 ? (
                        <p className="text-xs text-ink-subtle">No topics logged yet.</p>
                      ) : (
                        <ul className="space-y-1 text-xs text-ink-muted">
                          {chapter.topics.map((topic) => (
                            <li key={topic.id}>• {topic.title}</li>
                          ))}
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

      {/* Waiting on Weekly Revisions */}
      {data.waitingChapters.length > 0 && (
        <section className="panel overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/80 px-5 py-4">
            <div className="flex items-start gap-3">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-day3" />
              <div>
                <h2 className="text-sm font-semibold text-ink">Waiting on Weekly Revisions</h2>
                <p className="text-xs text-ink-subtle">
                  Completed chapters stay held back here until every topic completes all 4 Sunday
                  revisions.
                </p>
              </div>
            </div>
            <span className="tabular-nums rounded-full border border-day3-line bg-day3-soft px-2.5 py-0.5 font-mono text-xs font-medium text-day3">
              {data.waitingChapters.length} waiting
            </span>
          </div>

          <ul className="divide-y divide-line/70">
            {data.waitingChapters.map((chapter) => {
              const color = getSubjectColor(chapter.subjectColor);
              const expanded = expandedWaiting.has(chapter.chapterId);
              const isBusy = busyChapterId === chapter.chapterId;

              return (
                <li key={chapter.chapterId} className="px-4 py-3.5 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleSet(setExpandedWaiting, chapter.chapterId)}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                    >
                      {expanded ? (
                        <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" />
                      ) : (
                        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-ink">{chapter.chapterName}</span>
                          <span className="tabular-nums rounded-full border border-day3-line bg-day3-soft px-2 py-0.5 font-mono text-[10px] text-day3">
                            {chapter.solidifiedTopics}/{chapter.totalTopics} solidified
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-ink-subtle">
                          <span className="inline-flex items-center gap-1.5 text-ink-muted">
                            <span className={cn("h-1.5 w-1.5 rounded-full", color.dot)} />
                            {chapter.subjectName}
                          </span>
                          <span>
                            {chapter.remainingTopics} topic
                            {chapter.remainingTopics === 1 ? "" : "s"} left
                          </span>
                          {chapter.completedDate && (
                            <span>Finished {formatCompactDate(chapter.completedDate, true)}</span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          updateChapterStatus(
                            chapter.chapterId,
                            "in_progress",
                            `Moved "${chapter.chapterName}" back to in progress.`,
                          )
                        }
                        title="Reopen as in progress"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-ink-subtle transition hover:bg-linen hover:text-ink disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reopen
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          updateChapterStatus(
                            chapter.chapterId,
                            "retired",
                            `Retired "${chapter.chapterName}" from monthly rotation.`,
                          )
                        }
                        title="Pause/retire from monthly rotation"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-ink-subtle transition hover:bg-linen hover:text-ink disabled:opacity-50"
                      >
                        <Archive className="h-3 w-3" />
                        Retire
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-2.5 ml-6 space-y-2 rounded-xl border border-line bg-paper/55 px-3.5 py-2.5">
                      {chapter.chapterNotes && (
                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink-muted">
                          {chapter.chapterNotes}
                        </p>
                      )}
                      <ul className="space-y-1 text-xs">
                        {chapter.topics.map((topic) => (
                          <li
                            key={topic.id}
                            className="flex flex-wrap items-baseline justify-between gap-2"
                          >
                            <span
                              className={topic.stage === "solidified" ? "text-ink-subtle" : "text-ink"}
                            >
                              <span className="mr-2 text-ink-subtle">•</span>
                              {topic.title}
                            </span>
                            <span
                              className={cn(
                                "font-mono text-[10px]",
                                topic.stage === "solidified"
                                  ? "text-ink-subtle"
                                  : topic.stage === "weekly"
                                    ? "text-weekly"
                                    : topic.stage === "day3"
                                      ? "text-day3"
                                      : "text-day0",
                              )}
                            >
                              {STAGE_LABEL[topic.stage] ?? topic.stage}
                              {topic.stage === "weekly" ? ` ${topic.weeklyCompletedCount}/4` : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Retired Chapters */}
      {data.retiredChapters.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-line bg-card/80">
          <button
            type="button"
            onClick={() => setShowRetired((prev) => !prev)}
            className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-medium text-ink-muted transition hover:text-ink"
          >
            <span className="inline-flex items-center gap-2">
              {showRetired ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              Retired / paused chapters ({data.retiredChapters.length})
            </span>
            <span className="text-[11px] text-ink-subtle">Excluded from rotation</span>
          </button>

          {showRetired && (
            <ul className="divide-y divide-line/70 border-t border-line/70">
              {data.retiredChapters.map((chapter) => {
                const color = getSubjectColor(chapter.subjectColor);
                const isBusy = busyChapterId === chapter.chapterId;
                return (
                  <li
                    key={chapter.chapterId}
                    className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{chapter.chapterName}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-ink-subtle">
                        <span className="inline-flex items-center gap-1">
                          <span className={cn("h-1.5 w-1.5 rounded-full", color.dot)} />
                          {chapter.subjectName}
                        </span>
                        <span>· {chapter.topicCount} topics</span>
                        <span>· {chapter.monthlyReviewCount}× monthly</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        updateChapterStatus(
                          chapter.chapterId,
                          "completed",
                          `Restored "${chapter.chapterName}" as completed.`,
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-medium text-ink transition hover:border-line-strong disabled:opacity-50"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      Restore
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Monthly Revision History */}
      {data.recentHistory.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-subtle">
            Recent monthly completions
          </h2>
          <div className="overflow-hidden rounded-2xl border border-line bg-card">
            <ul className="divide-y divide-line/70">
              {data.recentHistory.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-ink">{log.chapterNameSnapshot}</span>
                    <span className="text-ink-subtle"> · {log.subjectNameSnapshot}</span>
                  </div>
                  <span className="tabular-nums font-mono text-[11px] text-ink-subtle">
                    {formatShortDate(log.reviewDate, true)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      {/* Confirm Early Pull Dialog */}
      {confirmPullOpen && nextCycle && nextBatchPreview.length > 0 && (
        <Dialog
          label={`Pull ${nextCycle.label} batch now?`}
          busy={pulling}
          close={() => setConfirmPullOpen(false)}
        >
          {pullError && (
            <p role="alert" className="text-sm text-day3">
              {pullError}
            </p>
          )}
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-ink-muted">
              This will append the next{" "}
              <strong className="font-medium text-ink">
                {nextBatchPreview.length} chapter{nextBatchPreview.length === 1 ? "" : "s"}
              </strong>{" "}
              from your FIFO rotation pool to the back of your active survey. The{" "}
              <strong className="font-medium text-ink">{nextCycle.label}</strong> cycle (scheduled for{" "}
              {formatShortDate(nextCycle.cycleDate, true)}) will be marked released so it won&apos;t
              drop a duplicate batch later.
            </p>

            <ul className="max-h-56 divide-y divide-line/70 overflow-y-auto rounded-xl border border-line bg-paper/60">
              {nextBatchPreview.map((chapter, idx) => {
                const color = getSubjectColor(chapter.subjectColor);
                return (
                  <li
                    key={chapter.chapterId}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs"
                  >
                    <span className="tabular-nums w-5 shrink-0 font-mono text-[11px] text-ink-subtle">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", color.dot)} />
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">
                      {chapter.chapterName}
                    </span>
                    <span className="shrink-0 text-[11px] text-ink-subtle">{chapter.subjectName}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-line bg-paper/45 px-5 py-3.5">
            <button
              type="button"
              disabled={pulling}
              onClick={() => setConfirmPullOpen(false)}
              className="h-9 rounded-xl border border-line-strong bg-card px-3.5 text-xs font-medium text-ink transition hover:bg-paper disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={pulling}
              data-focus
              onClick={handlePullEarly}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-monthly-solid px-4 text-xs font-medium text-white transition hover:bg-monthly-solid-hover disabled:opacity-55"
            >
              <FastForward className="h-3.5 w-3.5" />
              {pulling
                ? "Pulling..."
                : `Pull ${nextBatchPreview.length} chapter${nextBatchPreview.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
