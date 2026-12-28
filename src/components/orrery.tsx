"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Check, Pause, Pencil, Play, X } from "lucide-react";
import { getSubjectColor } from "@/lib/colors";
import type { QueueTopicDTO } from "@/lib/queries";
import { WEEKLY_TARGET_REVIEWS } from "@/lib/schedule";
import { SkyPlate, radii, polar } from "./sky-plate";
import { useObservatory } from "./launch";
import { stages, labels, TopicInfo, type Stage } from "./topic";

type OrreryProps = {
  today: string;
  topics: QueueTopicDTO[];
  fixed: number;
  filter: Stage | null;
  flight?: string;
  busy: boolean;
  edit: (topic: QueueTopicDTO) => void;
  complete: (topic: QueueTopicDTO) => void;
};

const offset = [-41, 152, -125];
const percent = (n: number) => `${50 + n / 6.2}%`;

export function Orrery({ today, topics, fixed, filter, flight, busy, edit, complete }: OrreryProps) {
  const [selected, setSelected] = useState<{ id: string; right: boolean }>();
  const [paused, setPaused] = useState(false);
  const { launchedId, launch } = useObservatory();
  const plot = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pinned = useRef(false);
  const dismiss = () => {
    pinned.current = false;
    setSelected(undefined);
  };
  const active = topics.find((t) => t.id === selected?.id && (!filter || t.stage === filter));
  const show = (id: string, el: HTMLButtonElement) => {
    if (busy || !plot.current) return;
    trigger.current = el;
    const rect = plot.current.getBoundingClientRect();
    setSelected({
      id,
      right: el.getBoundingClientRect().left < rect.left + rect.width / 2 - el.offsetWidth / 2,
    });
  };

  return (
    <div
      className="orrery-field relative grid min-w-0 place-items-center overflow-hidden p-3 sm:p-5"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          trigger.current?.focus();
          dismiss();
        }
      }}
      onClick={(e) => {
        if (!(e.target as Element).closest("button,article")) dismiss();
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) dismiss();
      }}
      onPointerLeave={() => {
        if (!pinned.current && !plot.current?.contains(document.activeElement)) dismiss();
      }}
    >
      <div
        ref={plot}
        className="orbit-chart relative aspect-square w-full max-w-[500px]"
        data-paused={paused || !!active || busy}
      >
        <SkyPlate fixed={fixed} />
        <button
          type="button"
          aria-label="Launch a topic"
          title="Launch a topic"
          onClick={() => launch()}
          className="absolute top-1/2 left-1/2 z-10 grid aspect-square w-[13%] -translate-1/2 place-items-center rounded-full text-xl text-[#713c05] opacity-0 transition hover:opacity-100 focus-visible:opacity-100"
        >
          +
        </button>
        {stages.map((stage, index) => {
          const items = topics.filter((t) => t.stage === stage);
          const muted = filter && stage !== filter;
          return (
            <div
              key={stage}
              className="planet-track pointer-events-none absolute inset-0"
              style={{ animationDuration: `${170 + index * 80}s`, opacity: muted ? 0.12 : 1 }}
            >
              {items.map((t, i) => {
                const angle = offset[index] + (360 * i) / items.length;
                const { x, y } = polar(angle, radii[stage]);
                const destination =
                  stage === "weekly" && t.weeklyCompletedCount + 1 < WEEKLY_TARGET_REVIEWS
                    ? "weekly"
                    : (stages[index + 1] ?? "solidified");
                const end = polar(angle + 24, radii[destination]);
                const due = t.nextDueDate && t.nextDueDate < today;
                const moving = flight === t.id;
                return (
                  <div
                    key={t.id}
                    className="absolute inset-0"
                    style={
                      {
                        "--x": percent(x),
                        "--y": percent(y),
                        "--ex": percent(end.x),
                        "--ey": percent(end.y),
                        "--diameter": `clamp(12px, ${Math.min(5.6, (radii[stage] * 0.76) / items.length)}cqw, 28px)`,
                      } as CSSProperties
                    }
                  >
                    {moving &&
                      [1, 2, 3, 4].map((n) => (
                        <i
                          key={n}
                          className="planet-position absolute flying light-trail"
                          style={{ animationDelay: n * 32 + "ms" }}
                        />
                      ))}
                    <div
                      className={`planet-position absolute ${moving ? "flying" : t.id === launchedId ? "igniting" : ""}`}
                    >
                      <button
                        className="topic-planet pointer-events-auto"
                        aria-expanded={active?.id === t.id}
                        disabled={!!muted}
                        aria-label={`${t.title}, ${t.subjectName}, ${labels[stage]}${due ? ", overdue" : ""}`}
                        onPointerEnter={(e) => {
                          if (e.pointerType === "mouse" && !pinned.current) show(t.id, e.currentTarget);
                        }}
                        onFocus={(e) => {
                          // Touch focus happens before pointer-up. Opening the card here would
                          // put it over the tapped star and redirect the click to the chart.
                          if (!e.currentTarget.matches(":focus-visible")) return;
                          pinned.current = true;
                          show(t.id, e.currentTarget);
                        }}
                        onClick={(e) => {
                          pinned.current = true;
                          show(t.id, e.currentTarget);
                          if (e.detail === 0) requestAnimationFrame(() => mark.current?.focus());
                        }}
                      >
                        <span
                          className={`planet-face ${getSubjectColor(t.subjectColor).dot} ${due ? "overdue" : ""}`}
                        >
                          {stage === "weekly" &&
                            Array.from({ length: WEEKLY_TARGET_REVIEWS }, (_, n) => (
                              <i
                                key={n}
                                className={n < t.weeklyCompletedCount ? "bg-weekly" : "bg-line-strong"}
                                style={{ transform: `rotate(${n * 90}deg)` }}
                              />
                            ))}
                        </span>
                      </button>
                      {moving && <span className="star-burst" />}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <button
        className="icon-btn absolute top-2 right-2 z-10 motion-reduce:hidden"
        onClick={() => setPaused(!paused)}
        title={paused ? "Resume orbits" : "Pause orbits"}
        aria-label={paused ? "Resume orbits" : "Pause orbits"}
      >
        {paused ? <Play size={15} /> : <Pause size={15} />}
      </button>
      {active && !flight && (
        <article
          className={`absolute top-1/2 z-20 max-h-[92%] w-[min(280px,90%)] -translate-y-1/2 space-y-3 overflow-auto rounded-2xl border border-line-strong bg-card p-4 shadow-xl ${selected?.right ? "right-3" : "left-3"}`}
        >
          <div className="flex items-center justify-between">
            <span className="atlas-label" style={{ color: `var(--${active.stage})` }}>
              {labels[active.stage]}
            </span>
            <button
              className="icon-btn !size-6"
              aria-label="Close topic"
              onClick={() => {
                trigger.current?.focus();
                dismiss();
              }}
            >
              <X size={16} />
            </button>
          </div>
          <h3 className="font-display text-2xl leading-tight">{active.title}</h3>
          <TopicInfo topic={active} today={today} />
          {active.notes && (
            <p className="max-h-28 overflow-auto text-sm whitespace-pre-wrap text-ink-muted">
              {active.notes}
            </p>
          )}
          <div className="flex items-center gap-2">
            <button
              ref={mark}
              className="btn btn-primary flex-1"
              disabled={busy}
              onClick={() => {
                dismiss();
                complete(active);
              }}
            >
              <Check size={16} />
              Mark revised
            </button>
            <button
              className="icon-btn"
              disabled={busy}
              aria-label="Edit topic"
              onClick={() => {
                dismiss();
                edit(active);
              }}
            >
              <Pencil size={15} />
            </button>
          </div>
        </article>
      )}
    </div>
  );
}
