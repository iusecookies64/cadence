"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Check, ChevronLeft, ChevronRight, Repeat2, Moon, Sun, Telescope } from "lucide-react";
import type { ScheduleData } from "@/lib/queries";
import { getSubjectColor } from "@/lib/colors";
import {
  WEEKLY_TARGET_REVIEWS,
  addDays,
  formatCompactDate,
  formatLongDate,
  formatShortDate,
} from "@/lib/schedule";
import { useSound } from "./sound-provider";
import { cn } from "@/lib/utils";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const STAGE_PILL: Record<string, { label: string; cls: string }> = {
  day0: { label: "Same-day", cls: "bg-day0-soft text-day0" },
  day3: { label: "3-day", cls: "bg-day3-soft text-day3" },
  weekly: { label: "Sunday", cls: "bg-weekly-soft text-weekly" },
  monthly: { label: "Monthly", cls: "bg-monthly-soft text-monthly" },
};

export function ScheduleView({ data }: { data: ScheduleData }) {
  const { play } = useSound();
  const defaultSelected =
    Number(data.today.slice(5, 7)) === data.month && data.days[data.today]
      ? data.today
      : `${data.year}-${String(data.month).padStart(2, "0")}-01`;

  const [selectedDate, setSelectedDate] = useState(defaultSelected);

  const dates: string[] = [];
  for (let i = 0; i < 42; i += 1) {
    dates.push(addDays(data.gridStart, i));
  }

  const prevMonth =
    data.month === 1 ? { y: data.year - 1, m: 12 } : { y: data.year, m: data.month - 1 };
  const nextMonth =
    data.month === 12 ? { y: data.year + 1, m: 1 } : { y: data.year, m: data.month + 1 };
  const monthPrefix = `${data.year}-${String(data.month).padStart(2, "0")}-`;

  const activeDay = data.days[selectedDate] ?? data.days[defaultSelected];

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-subtle">
            Star Chart · Revision forecast
          </p>
          <h1 className="page-title">
            {MONTH_NAMES[data.month - 1]} {data.year}
          </h1>
        </div>

        <div className="inline-flex items-center justify-between gap-1 rounded-xl border border-line bg-card p-1 shadow-xs">
          <Link
            href={`/schedule?year=${prevMonth.y}&month=${prevMonth.m}`}
            aria-label="Previous month"
            className="rounded-lg p-2 text-ink-muted transition hover:bg-paper hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <Link
            href="/schedule"
            onClick={() => setSelectedDate(data.today)}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-paper"
          >
            Today
          </Link>
          <Link
            href={`/schedule?year=${nextMonth.y}&month=${nextMonth.m}`}
            aria-label="Next month"
            className="rounded-lg p-2 text-ink-muted transition hover:bg-paper hover:text-ink"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <div
        id="forecast"
        className="grid scroll-mt-20 gap-6 lg:grid-cols-[1.65fr_minmax(245px,1fr)] lg:items-start"
      >
        {/* Calendar Matrix */}
        <section className="overflow-hidden panel rounded-2xl">
          <div className="grid grid-cols-7 border-b border-line bg-linen/65">
            {WEEKDAYS.map((day, idx) => (
              <div
                key={day}
                className={cn(
                  "py-2.5 text-center font-mono text-[11px] font-medium uppercase tracking-wider",
                  idx === 0 ? "text-weekly" : "text-ink-subtle",
                )}
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-line/65">
            {dates.map((dateStr, idx) => {
              const info = data.days[dateStr];
              const inMonth = dateStr.startsWith(monthPrefix);
              const isToday = dateStr === data.today;
              const isSelected = dateStr === activeDay.date;
              const isSunday = idx % 7 === 0;
              const dayNum = Number(dateStr.slice(8, 10));
              const due = info.dueDay0.length + info.dueDay3.length + info.dueWeekly.length;
              const load = due + info.completedLogs.length;
              const label = [
                formatLongDate(dateStr),
                due + " due",
                info.completedLogs.length + " revised",
                info.monthlyCycle ? "Monthly Sunday" : "",
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <button
                  key={dateStr}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={label}
                  title={label}
                  onClick={() => {
                    setSelectedDate(dateStr);
                    play("tick");
                    if (window.innerWidth < 1024)
                      requestAnimationFrame(() => {
                        document.getElementById("lineup")?.scrollIntoView({ block: "start" });
                      });
                  }}
                  style={
                    {
                      "--load": load ? Math.min(90, 23 + Math.sqrt(load) * 18) + "%" : "0%",
                      "--halo": info.monthlyCycle
                        ? "var(--monthly)"
                        : isSunday
                          ? "var(--weekly)"
                          : "var(--brass-bright)",
                    } as CSSProperties
                  }
                  className={cn(
                    "chart-day relative flex min-h-[66px] flex-col items-center justify-between gap-1 px-0.5 py-2 text-center transition sm:min-h-[82px]",
                    !inMonth && "opacity-55",
                    isSunday && "bg-weekly-soft/35",
                    isSelected ? "bg-brass-soft/45 ring-2 ring-inset ring-brass" : "hover:bg-paper/85",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-6 place-items-center rounded-full font-mono text-xs",
                      isToday && "bg-ink font-semibold text-paper",
                    )}
                  >
                    {dayNum}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[11px]">
                    {info.monthlyCycle ? (
                      <Telescope size={14} className="text-monthly" />
                    ) : (
                      isSunday && <Sun size={12} className="text-weekly" />
                    )}
                    {due > 0 ? (
                      due
                    ) : info.completedLogs.length > 0 ? (
                      <span className="flex items-center text-weekly">
                        <Check size={11} />
                        {info.completedLogs.length}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex h-1.5 items-end gap-0.5 sm:gap-1">
                    {info.dueDay0.length > 0 && <span className="size-1.5 rounded-full bg-day0" />}
                    {info.dueDay3.length > 0 && <span className="size-1.5 rounded-full bg-day3" />}
                    {info.dueWeekly.length > 0 && <span className="size-1.5 rounded-full bg-weekly" />}
                    {info.learned.length > 0 && !info.dueDay0.length && (
                      <span className="size-1.5 rounded-full border border-ink-subtle" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line bg-paper/50 px-4 py-2.5 text-[11px] text-ink-subtle">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-day0" />
              Same-day
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-day3" />
              3-day
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-weekly" />
              Sunday weekly
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Telescope className="text-monthly" size={14} />
              Monthly Sunday
            </span>
          </div>
          <p className="flex items-center gap-2 border-t border-line px-4 py-3 text-xs text-ink-muted">
            <Moon size={15} className="shrink-0 text-brass" />
            Brighter days have more due or completed reviews.
          </p>
        </section>

        {/* Day Inspector */}
        <aside id="lineup" className="scroll-mt-24 space-y-4" aria-live="polite" key={activeDay.date}>
          <div className="panel animate-fade-up rounded-2xl p-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
              Day lineup
            </p>
            <h2 className="font-display mt-1 text-xl font-normal text-ink">
              {activeDay ? formatLongDate(activeDay.date) : ""}
            </h2>

            {activeDay?.monthlyCycle && (
              <Link
                href="/monthly"
                className="mt-3 flex items-center gap-2.5 rounded-xl border border-monthly-line bg-monthly-soft px-3.5 py-2.5 text-xs text-monthly transition hover:bg-monthly-soft-hover"
              >
                <Repeat2 className="h-4 w-4 shrink-0" />
                <span>
                  <strong>{activeDay.monthlyCycle.label}</strong> Survey Night (nearest Sunday to{" "}
                  {formatCompactDate(activeDay.monthlyCycle.monthEndDate)})
                </span>
              </Link>
            )}

            {activeDay &&
            activeDay.dueDay0.length === 0 &&
            activeDay.dueDay3.length === 0 &&
            activeDay.dueWeekly.length === 0 &&
            activeDay.learned.length === 0 &&
            activeDay.completedLogs.length === 0 ? (
              <p className="mt-4 text-xs text-ink-subtle">
                Nothing logged, scheduled, or completed on this date.
              </p>
            ) : (
              <div className="mt-4 space-y-4 text-xs">
                {[
                  { label: "Due · Same-Day", items: activeDay?.dueDay0 ?? [], dot: "bg-day0" },
                  { label: "Due · 3-Day", items: activeDay?.dueDay3 ?? [], dot: "bg-day3" },
                  { label: "Due · Sunday", items: activeDay?.dueWeekly ?? [], dot: "bg-weekly" },
                ]
                  .filter((group) => group.items.length > 0)
                  .map((group) => (
                    <div key={group.label} className="space-y-1.5">
                      <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
                        <span className={cn("h-1.5 w-1.5 rounded-full", group.dot)} />
                        {group.label} ({group.items.length})
                      </p>
                      <ul className="space-y-1.5">
                        {group.items.map((topic) => {
                          const color = getSubjectColor(topic.subjectColor);
                          return (
                            <li
                              key={topic.id}
                              className="rounded-xl border border-line bg-paper/55 px-3 py-2"
                            >
                              <p className="font-medium text-ink">{topic.title}</p>
                              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-subtle">
                                <span className={cn("h-1.5 w-1.5 rounded-full", color.dot)} />
                                {topic.subjectName} / {topic.chapterName}
                                {topic.stage === "weekly" && (
                                  <span className="font-mono text-weekly">
                                    · {topic.weeklyCompletedCount + 1}/{WEEKLY_TARGET_REVIEWS}
                                  </span>
                                )}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}

                {activeDay && activeDay.learned.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
                      Learned on this day ({activeDay.learned.length})
                    </p>
                    <ul className="space-y-1 text-ink-muted">
                      {activeDay.learned.map((t) => (
                        <li key={t.id}>
                          • <span className="text-ink">{t.title}</span>{" "}
                          <span className="text-ink-subtle">({t.subjectName})</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeDay && activeDay.completedLogs.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
                      Revised ({activeDay.completedLogs.length})
                    </p>
                    <ul className="space-y-1">
                      {activeDay.completedLogs.map((log) => {
                        const pill = STAGE_PILL[log.stage] ?? STAGE_PILL.day0;
                        return (
                          <li key={log.id} className="flex items-center justify-between gap-2">
                            <span className="truncate text-ink">{log.titleSnapshot}</span>
                            <span
                              className={cn(
                                "shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px]",
                                pill.cls,
                              )}
                            >
                              {pill.label}
                              {log.weeklyNumber ? ` ${log.weeklyNumber}/4` : ""}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
            <a
              href="#forecast"
              className="mt-4 inline-block text-sm text-brass underline underline-offset-4 lg:hidden"
            >
              Back to calendar
            </a>
          </div>
        </aside>
      </div>

      {/* Bottom Reference Row: Upcoming Monthly Sundays & Recent Revisions */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="panel rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-ink">Upcoming Monthly Sundays</h2>
          <p className="mt-0.5 text-xs text-ink-subtle">
            Always the Sunday strictly closest to the final calendar day of each month.
          </p>
          <ul className="mt-4 divide-y divide-line/70 text-xs">
            {data.upcomingMonthlyCycles.map((cycle) => (
              <li key={cycle.cycleKey} className="flex items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-medium text-ink">{cycle.label}</span>
                  <span className="ml-2 text-[11px] text-ink-subtle">
                    ends {formatCompactDate(cycle.monthEndDate)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {cycle.released && (
                    <span className="rounded-full bg-monthly-soft px-2 py-0.5 font-mono text-[10px] text-monthly">
                      {cycle.pulledEarly ? "Pulled" : "Queued"}
                    </span>
                  )}
                  <span className="tabular-nums font-mono text-ink">
                    {formatShortDate(cycle.cycleDate, true)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-ink">Recent revisions</h2>
          <p className="mt-0.5 text-xs text-ink-subtle">Latest completed checks across all queues.</p>
          {data.recentLogs.length === 0 ? (
            <p className="mt-4 text-xs text-ink-subtle">
              Once you mark a topic or monthly chapter revised, your activity will appear here.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line/70 text-xs">
              {data.recentLogs.slice(0, 8).map((log) => {
                const pill = STAGE_PILL[log.stage] ?? STAGE_PILL.day0;
                return (
                  <li key={log.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{log.titleSnapshot}</p>
                      <p className="truncate text-[11px] text-ink-subtle">
                        {log.subjectNameSnapshot}
                        {log.itemType === "topic" ? ` / ${log.chapterNameSnapshot}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={cn("rounded px-1.5 py-0.5 font-mono text-[10px]", pill.cls)}>
                        {pill.label}
                        {log.weeklyNumber ? ` ${log.weeklyNumber}/4` : ""}
                      </span>
                      <span className="tabular-nums font-mono text-[11px] text-ink-subtle">
                        {formatCompactDate(log.reviewDate)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
