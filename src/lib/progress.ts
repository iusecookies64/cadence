import type { ReviewStage, TopicStage } from "../db/schema";
import { addDays, getDayOfWeek, WEEKLY_TARGET_REVIEWS } from "./schedule.ts";

const ranks = [
  { name: "Stargazer", minimum: 0 },
  { name: "Observer", minimum: 25 },
  { name: "Navigator", minimum: 100 },
  { name: "Cartographer", minimum: 250 },
  { name: "Astronomer", minimum: 500 },
  { name: "Astrophysicist", minimum: 1000 },
];

export function lumenFor(stage: ReviewStage, weeklyNumber?: number | null) {
  if (stage === "monthly") return 15;
  if (stage === "weekly") return weeklyNumber === WEEKLY_TARGET_REVIEWS ? 13 : 3;
  return stage === "day3" ? 2 : 1;
}

type Activity = {
  stage: ReviewStage;
  reviewDate: string;
  weeklyNumber: number | null;
  due: string | null;
  queued: string | null;
};

type Pending = { stage: TopicStage; due: string | null; queued: string };

export type Progress = ReturnType<typeof calculateProgress>;

// A date counts when the learner reviewed something and both daily queues
// ended empty. Reconstruct overdue spans from the pre-review queue snapshots.
// The upper bound is exclusive, so catching up counts on the day it happens.
export function calculateProgress(
  today: string,
  logs: Activity[],
  pending: Pending[],
  topicCount: number,
  readyChapters: number,
) {
  const events = new Map<string, { daily: number; weekly: number; reviews: number; sundays: number }>();
  function event(date: string) {
    let day = events.get(date);
    if (!day) {
      day = { daily: 0, weekly: 0, reviews: 0, sundays: 0 };
      events.set(date, day);
    }
    return day;
  }
  function block(
    stage: TopicStage | ReviewStage,
    due: string | null,
    queued: string | null,
    end?: string,
  ) {
    if (!due || stage === "monthly" || stage === "solidified") return;
    const start = queued && queued > due ? queued : due;
    if (end && start >= end) return;
    const queue = stage === "weekly" ? "weekly" : "daily";
    event(start)[queue]++;
    if (end) event(end)[queue]--;
  }

  let lumen = 0,
    todayLumen = 0,
    most = 0,
    solidified = 0;
  for (const log of logs) {
    const amount = lumenFor(log.stage, log.weeklyNumber);
    lumen += amount;
    if (log.reviewDate === today) todayLumen += amount;
    const day = event(log.reviewDate);
    most = Math.max(most, ++day.reviews);
    if (log.stage === "weekly") {
      day.sundays++;
      if (log.weeklyNumber === WEEKLY_TARGET_REVIEWS) solidified++;
    }
    block(log.stage, log.due, log.queued, log.reviewDate);
  }
  for (const item of pending) block(item.stage, item.due, item.queued);

  const clear = new Set<string>();
  const clearedSundays = new Set<string>();
  let daily = 0,
    weekly = 0,
    ritual = false;
  for (const date of [...events.keys()].sort()) {
    const day = events.get(date)!;
    daily += day.daily;
    weekly += day.weekly;
    if (day.reviews && daily === 0) clear.add(date);
    if (day.sundays && weekly === 0 && getDayOfWeek(date) === 0) {
      clearedSundays.add(date);
      if ([7, 14, 21].every((offset) => clearedSundays.has(addDays(date, -offset)))) ritual = true;
    }
  }
  let streak = 0;
  // An unfinished today doesn't break yesterday's streak.
  for (
    let date = clear.has(today) ? today : addDays(today, -1);
    clear.has(date);
    date = addDays(date, -1)
  ) {
    streak += getDayOfWeek(date) === 0 ? 2 : 1;
  }
  const beats = Array.from({ length: 35 }, (_, i) => {
    const date = addDays(today, i - 34);
    return { date, clear: clear.has(date), count: events.get(date)?.reviews ?? 0 };
  });
  const rankIndex = ranks.filter((rank) => rank.minimum <= lumen).length - 1;
  const achievements = [
    {
      name: "First Light",
      detail: "Log your first topic",
      earned: topicCount > 0 || logs.some((log) => log.stage !== "monthly"),
    },
    { name: "Full Orbit", detail: "Solidify a topic", earned: solidified > 0 },
    { name: "Sunday Ritual", detail: "Clear weekly reviews on 4 consecutive Sundays", earned: ritual },
    { name: "Supernova", detail: "Finish 25 reviews in a day", earned: most >= 25 },
    { name: "Archivist", detail: "Have 10 chapters in monthly rotation", earned: readyChapters >= 10 },
  ];
  return {
    lumen,
    todayLumen,
    rank: ranks[rankIndex],
    next: ranks[rankIndex + 1] ?? null,
    streak,
    beats,
    achievements,
  };
}
