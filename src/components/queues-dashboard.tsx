"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useReducedMotion } from "motion/react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarClock,
  List,
  Orbit,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Telescope,
} from "lucide-react";
import type { DashboardData, QueueTopicDTO } from "@/lib/queries";
import {
  formatCompactDate,
  formatHeadlineDate,
  formatShortDate,
  getDayOfWeek,
} from "@/lib/schedule";
import { errorMessage, revise, undoReview } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import { useObservatory } from "./launch";
import { useToast } from "./toast-provider";
import { useSound } from "./sound-provider";
import { Dialog } from "./dialog";
import { Orrery } from "./orrery";
import { labels, stages, TopicEditor, TopicList, type Stage } from "./topic";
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
  const [panel, setPanel] = useState<"log" | "ahead">();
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
    <div className="orbit-game">
      <header className="orbit-title">
        <h1 className="engraving">The Orrery</h1>
        <p>{formatHeadlineDate(today)}</p>
      </header>
      <div className="stage-keys" role="group" aria-label="Filter topic queues">
        {stages.map((stage, index) => (
          <button
            key={stage}
            className="orbit-filter"
            data-stage={stage}
            aria-pressed={filter === stage}
            title={prompts[index]}
            onClick={() => {
              setFilter(filter === stage ? null : stage);
              play("select");
            }}
          >
            <span className="orbit-gem" aria-hidden="true" />
            <span>{labels[stage]}</span>
            <strong>{queues[`${stage}Pending`].length}</strong>
          </button>
        ))}
      </div>
      <div className="map-tools">
        <button
          onClick={() => {
            setList(!list);
            play("select");
          }}
          aria-label={list ? "Orbits" : "List"}
        >
          <span className="round-control">{list ? <Orbit /> : <List />}</span>
          {list ? "Orbits" : "Topic list"}
        </button>
        <button
          onClick={() => {
            setPanel("ahead");
            play("select");
          }}
        >
          <span className="round-control">
            <CalendarClock />
          </span>
          Upcoming
        </button>
        <button
          onClick={() => {
            setPanel("log");
            play("select");
          }}
        >
          <span className="round-control">
            <BookOpen />
          </span>
          Logbook
        </button>
      </div>

      {list ? (
        <div className="queue-scroll game-frame" key={filter ?? "all"}>
          <p className="atlas-label text-center text-brass">Oldest first in each queue</p>
          {stages
            .filter((stage) => !filter || stage === filter)
            .map((stage) => (
              <section key={stage} className="border-t border-line">
                <h2
                  className="bg-paper/65 px-5 py-3 text-sm font-medium"
                  style={{ color: `var(--${stage})` }}
                >
                  {labels[stage]} · {queues[`${stage}Pending`].length}
                </h2>
                <TopicList
                  items={queues[`${stage}Pending`]}
                  today={today}
                  busy={busy}
                  complete={complete}
                  edit={setEditing}
                />
              </section>
            ))}
        </div>
      ) : (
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

      <div className="play-controls">
        <p aria-live="polite">
          {visible.length
            ? `${visible.length} ${visible.length === 1 ? "topic" : "topics"} due`
            : filter
              ? `${labels[filter]} orbit clear`
              : "All orbits clear"}
          {filter ? (
            <button onClick={() => setFilter(null)} className="ml-3 underline underline-offset-4">
              Show all orbits
            </button>
          ) : pending.length ? (
            !list && <span> · Select a planet to review</span>
          ) : next ? (
            <span> · Next arrival {formatShortDate(next)}</span>
          ) : null}
        </p>
        {pending.length ? (
          <button
            className="btn btn-primary game-action"
            disabled={!visible.length || busy}
            onClick={() => {
              setRun(true);
              play("select");
            }}
          >
            <Play size={15} fill="currentColor" />
            Start Revision Run
          </button>
        ) : (
          <button className="btn btn-primary game-action" onClick={() => launch()}>
            <Plus size={18} />
            {counts.totalTopics ? "Launch a topic" : "Launch your first topic"}
          </button>
        )}
      </div>

      {panel === "log" && (
        <Dialog label="Logbook" close={() => setPanel(undefined)}>
          <Link className="flex items-center gap-2 text-sm text-brass" href="/library#achievements">
            <Sparkles size={17} />
            {progress.rank.name} · {progress.lumen} lumen (+{progress.todayLumen} today)
            <ArrowRight size={15} className="ml-auto" />
          </Link>
          <section className="panel grid gap-4 p-4">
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
            className="flex items-center gap-4 rounded-2xl border border-monthly-line bg-monthly-soft/80 p-4 text-monthly transition hover:bg-monthly-soft-hover"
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
        </Dialog>
      )}
      {panel === "ahead" && (
        <Dialog label={`Scheduled ahead (${future.length})`} close={() => setPanel(undefined)}>
          {!future.length && <p className="text-sm text-ink-muted">No upcoming topics.</p>}
          <ul className="divide-y divide-line">
            {future.map((t) => (
              <li key={t.id} className="flex items-center gap-2 py-3 text-xs text-ink-muted">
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
          <Link href="/schedule" className="btn w-full">
            Open Star Chart <ArrowRight size={15} />
          </Link>
        </Dialog>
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
