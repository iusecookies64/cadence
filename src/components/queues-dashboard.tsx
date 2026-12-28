"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useReducedMotion } from "motion/react";
import {
  Activity,
  ArrowRight,
  Check,
  ChevronRight,
  List,
  Orbit,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Telescope,
} from "lucide-react";
import type { DashboardData, QueueTopicDTO } from "@/lib/queries";
import { formatCompactDate, formatHeadlineDate, formatShortDate, getDayOfWeek } from "@/lib/schedule";
import { errorMessage, revise, undoReview } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import { useObservatory } from "./launch";
import { useToast } from "./toast-provider";
import { useSound } from "./sound-provider";
import { Orrery } from "./orrery";
import { labels, stages, TopicEditor, TopicInfo, type Stage } from "./topic";
import { RevisionRun } from "./revision-run";

const prompts = ["First recall", "Second recall", "Four weekly passes"];
const order = (a: QueueTopicDTO, b: QueueTopicDTO) =>
  (a.nextDueDate ?? "").localeCompare(b.nextDueDate ?? "") ||
  a.queuedAt.localeCompare(b.queuedAt) ||
  a.id.localeCompare(b.id);

export function QueuesDashboard({ data }: { data: DashboardData }) {
  const { today, counts, queues } = data;
  const { launch, progress, launchedId } = useObservatory();
  const router = useRouter();
  const { showToast } = useToast();
  const { play } = useSound();
  const reduced = useReducedMotion();
  const [refreshing, refresh] = useTransition();
  const [list, setList] = useState(false);
  const [filter, setFilter] = useState<Stage | null>(null);
  const [editing, setEditing] = useState<QueueTopicDTO>();
  const [run, setRun] = useState(false);
  const [saving, setSaving] = useState(false);
  const [flight, setFlight] = useState<string>();
  const busy = saving || refreshing;
  const pending = stages.flatMap((stage) => queues[`${stage}Pending`]).sort(order);
  const visible = pending.filter((t) => !filter || t.stage === filter);
  const future = stages.flatMap((stage) => queues[`${stage}Upcoming`]).sort(order);
  const next = future[0]?.nextDueDate;
  const monthly = counts.monthlyPending;

  useEffect(() => {
    if (launchedId) setFilter(null);
  }, [launchedId]);

  async function complete(topic: QueueTopicDTO) {
    if (busy) return;
    setSaving(true);
    try {
      const result = await revise(topic);
      play(result.sound);
      if (!list && !reduced) {
        setFlight(topic.id);
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
      if (pending.filter((t) => t.stage === topic.stage).length === 1) play("cadence");
      showToast({
        message: `${result.summary} · +${result.points} lumen`,
        onUndo: async () => {
          try {
            await undoReview(result.reviewLogId);
            showToast({ message: "Revision undone." });
            refresh(() => router.refresh());
          } catch (err) {
            showToast({ tone: "error", message: errorMessage(err) });
          }
        },
      });
      refresh(() => {
        setFlight(undefined);
        router.refresh();
      });
    } catch (err) {
      showToast({ tone: "error", message: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <p className="atlas-label">{formatHeadlineDate(today)}</p>
          <h1 className="page-title">The Orrery</h1>
        </div>
        <div
          className="flex rounded-xl border border-line bg-linen/80 p-1"
          role="group"
          aria-label="Queue view"
        >
          {[
            { name: "Orbits", Icon: Orbit },
            { name: "List", Icon: List },
          ].map(({ name, Icon }, i) => (
            <button
              key={name}
              onClick={() => {
                setList(i === 1);
                play("select");
              }}
              aria-label={name}
              aria-pressed={Number(list) === i}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink-muted aria-pressed:bg-card aria-pressed:text-ink aria-pressed:shadow-xs"
            >
              <Icon size={16} />
              <span className="hidden sm:block">{name}</span>
            </button>
          ))}
        </div>
      </header>

      <div
        className={cn(
          "panel grid overflow-hidden rounded-3xl",
          !list && "lg:grid-cols-[1.7fr_minmax(290px,1fr)]",
        )}
      >
        {!list && (
          <Orrery
            topics={pending}
            today={today}
            fixed={counts.solidifiedTotal}
            filter={filter}
            busy={busy}
            flight={flight}
            complete={complete}
            edit={setEditing}
          />
        )}
        <div
          className={cn(
            "flex flex-col justify-center gap-3 p-4 sm:gap-5 sm:p-7",
            !list && "border-t border-line lg:border-t-0 lg:border-l xl:px-9",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2">
              <p className="atlas-label hidden items-center gap-2 !text-brass sm:flex">
                <Sparkles size={14} />
                Today’s revisions
              </p>
              <h2 className="font-display text-[28px] leading-none tracking-tight sm:text-[32px] sm:leading-tight">
                {pending.length
                  ? `${pending.length} ${pending.length === 1 ? "topic" : "topics"} due`
                  : "All orbits clear"}
              </h2>
              <p className="text-xs leading-relaxed text-ink-muted">
                {pending.length
                  ? list
                    ? "Oldest first in each queue."
                    : "Select a star to review a topic."
                  : next
                    ? `Next arrival ${formatShortDate(next)}.`
                    : counts.totalTopics
                      ? "You’re caught up on topic reviews."
                      : "Launch your first topic to get started."}
              </p>
            </div>
            {list && !!pending.length && (
              <button
                className="btn btn-primary"
                disabled={!visible.length || busy}
                onClick={() => setRun(true)}
              >
                <Play size={15} />
                Start Revision Run
              </button>
            )}
          </div>

          <div
            className={cn("grid grid-cols-3 gap-1 sm:gap-3", !list && "lg:grid-cols-1 lg:gap-1")}
            role="group"
            aria-label="Filter topic queues"
          >
            {stages.map((stage, index) => {
              const total = queues[`${stage}Pending`].length;
              return (
                <button
                  key={stage}
                  className="orbit-filter"
                  aria-pressed={filter === stage}
                  onClick={() => {
                    setFilter(filter === stage ? null : stage);
                    play("select");
                  }}
                >
                  <svg
                    viewBox="-16 -16 32 32"
                    className="size-8 shrink-0"
                    style={{ color: `var(--${stage})` }}
                    aria-hidden="true"
                  >
                    <circle r="13" stroke="currentColor" fill="none" opacity=".5" />
                    <circle r="9" stroke="currentColor" fill="none" strokeDasharray="1 2" />
                    <circle r="4" fill="currentColor" />
                    <circle
                      cy="-13"
                      r="3"
                      transform={`rotate(${45 + index * 122})`}
                      fill="currentColor"
                    />
                  </svg>
                  <span className="flex-1">
                    <span className="block text-sm font-medium">{labels[stage]}</span>
                    <span className="block text-[11px] text-ink-subtle">{prompts[index]}</span>
                  </span>
                  <span className="font-mono text-lg">{total}</span>
                  <ChevronRight size={14} className="text-ink-subtle" />
                </button>
              );
            })}
          </div>
          {filter && (
            <button
              className="self-start text-xs text-brass underline underline-offset-4"
              onClick={() => setFilter(null)}
            >
              Show all orbits
            </button>
          )}
          {(!list || !pending.length) &&
            (pending.length ? (
              <button
                className="btn btn-primary h-12"
                disabled={!visible.length || busy}
                onClick={() => {
                  setRun(true);
                  play("select");
                }}
              >
                <Play size={15} fill="currentColor" />
                {visible.length ? "Start Revision Run" : "Orbit clear"}
              </button>
            ) : (
              <button className="btn btn-primary h-12" onClick={() => launch()}>
                <Plus size={17} />
                Launch a topic
              </button>
            ))}
        </div>
        {list &&
          stages
            .filter((stage) => !filter || stage === filter)
            .map((stage) => (
              <section key={stage} className="border-t border-line">
                <h2
                  className="bg-paper/65 px-5 py-3 text-sm font-medium"
                  style={{ color: `var(--${stage})` }}
                >
                  {labels[stage]} · {queues[`${stage}Pending`].length}
                </h2>
                <ul className="divide-y divide-line">
                  {queues[`${stage}Pending`].map((topic) => (
                    <li
                      className={cn(
                        "flex items-start gap-3 px-4 py-4 sm:px-6",
                        launchedId === topic.id && "bg-brass-soft",
                      )}
                      key={topic.id}
                    >
                      <button
                        disabled={busy}
                        title="Mark revised"
                        aria-label={`Mark "${topic.title}" revised`}
                        className="grid size-7 shrink-0 place-items-center rounded-full border border-line-strong text-transparent hover:border-weekly hover:bg-weekly-soft hover:text-weekly"
                        onClick={() => complete(topic)}
                      >
                        <Check size={16} />
                      </button>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-medium">{topic.title}</p>
                        <TopicInfo topic={topic} today={today} />
                        {topic.notes && (
                          <details className="mt-2 text-xs text-ink-muted">
                            <summary>Note</summary>
                            <p className="py-2 whitespace-pre-wrap">{topic.notes}</p>
                          </details>
                        )}
                      </div>
                      <button
                        className="icon-btn"
                        disabled={busy}
                        aria-label={`Edit "${topic.title}"`}
                        onClick={() => setEditing(topic)}
                      >
                        <Pencil size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
      </div>

      <Link
        className="panel flex items-center gap-2 rounded-xl p-4 text-sm text-brass md:hidden"
        href="/library#achievements"
      >
        <Sparkles size={16} />
        {progress.rank.name} · {progress.lumen} lumen
        <ChevronRight className="ml-auto" size={16} />
      </Link>
      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <section className="panel grid gap-5 rounded-2xl p-5 sm:grid-cols-[1.08fr_1fr] sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <Activity size={16} className="text-brass" />
              Cadence streak{" "}
              <span className="ml-auto font-mono text-brass">{progress.streak} beats</span>
            </h2>
            <div className="mt-3 flex h-6 items-end gap-[3px]" aria-label="Last five weeks">
              {progress.beats.map((b) => {
                const sun = getDayOfWeek(b.date) === 0;
                return (
                  <span
                    key={b.date}
                    title={`${formatShortDate(b.date)} · ${b.count} revised${b.clear ? (sun ? " · 2 beats" : " · 1 beat") : ""}`}
                    className={cn(
                      "flex-1 rounded-sm",
                      b.clear ? "bg-brass-bright" : b.count ? "bg-weekly" : "bg-line-strong",
                      sun ? "h-full" : "h-3.5",
                    )}
                  />
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-ink-muted">Last 5 weeks · Sundays count twice</p>
          </div>
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              [counts.loggedToday, "Logged"],
              [counts.completedToday, "Revised"],
              [counts.solidifiedTotal, "Solidified"],
            ].map(([value, label], i) => (
              <div key={label} className="flex flex-col-reverse gap-1">
                <dt className="text-[11px] text-ink-muted">
                  {label}
                  <br />
                  {i === 2 ? "all time" : "today"}
                </dt>
                <dd className="font-mono text-xl">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <Link
          href="/monthly"
          className="flex items-center gap-4 rounded-2xl border border-monthly-line bg-monthly-soft/80 p-5 text-monthly transition hover:bg-monthly-soft-hover"
        >
          <Telescope size={28} strokeWidth={1.45} />
          <div className="flex-1">
            <h2 className="font-display text-2xl">Survey Night</h2>
            <p className="text-xs">
              {monthly
                ? `${monthly} chapter${monthly === 1 ? "" : "s"} to review`
                : data.nextMonthlyCycle
                  ? `Next batch · ${formatShortDate(data.nextMonthlyCycle.cycleDate)}`
                  : "Monthly chapters"}
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">
              {counts.monthlyPool} in pool · {counts.monthlyWaiting} finishing weekly
            </p>
          </div>
          <ArrowRight size={17} />
        </Link>
      </div>
      {future.length > 0 && (
        <details className="panel rounded-2xl px-5">
          <summary className="py-4 text-sm font-medium">Scheduled ahead ({future.length})</summary>
          <ul className="divide-y divide-line">
            {future.map((t) => (
              <li key={t.id} className="flex items-center gap-4 py-3 text-xs text-ink-muted">
                <span className="shrink-0 font-mono">
                  {t.nextDueDate && formatCompactDate(t.nextDueDate)}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="text-ink">{t.title}</strong> · {t.chapterName}
                </span>
                <span style={{ color: `var(--${t.stage})` }}>{labels[t.stage]}</span>
                <button
                  className="icon-btn"
                  onClick={() => setEditing(t)}
                  aria-label={`Edit "${t.title}"`}
                >
                  <Pencil size={14} />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {editing && <TopicEditor topic={editing} close={() => setEditing(undefined)} />}
      {run && (
        <RevisionRun
          items={visible}
          today={today}
          close={() => {
            setRun(false);
            refresh(() => router.refresh());
          }}
        />
      )}
    </div>
  );
}
