export const WEEKLY_TARGET_REVIEWS = 4;

export type SchedulableTopicStage = "day0" | "day3" | "weekly" | "solidified";
export type SchedulableChapterStatus = "in_progress" | "completed" | "retired";

export interface ChapterEligibilityInput {
  status: SchedulableChapterStatus;
  completedDate: string | null;
  completedAt: Date | string | null;
  createdAt: Date | string;
}

export interface ChapterTopicEligibilityInput {
  stage: SchedulableTopicStage;
  lastReviewedAt: Date | string | null;
}

export interface ChapterMonthlyEligibility {
  eligible: boolean;
  totalTopics: number;
  solidifiedTopics: number;
  remainingTopics: number;
  readyAt: Date | null;
  readyDate: string | null;
  latestTopicSolidifiedDate: string | null;
}

export interface MonthlyCycleInfo {
  cycleKey: string; // YYYY-MM (the calendar month represented by this cycle)
  cycleDate: string; // YYYY-MM-DD (the Sunday closest to month-end)
  monthEndDate: string; // YYYY-MM-DD
  year: number;
  month: number; // 1..12
  label: string; // e.g. "December 2026"
  shortLabel: string; // e.g. "Dec 2026"
}

export interface TopicScheduleInput {
  learnedDate: string;
  stage: SchedulableTopicStage;
  nextDueDate: string | null;
  weeklyCompletedCount: number;
}

export interface TopicScheduleTransition {
  nextStage: SchedulableTopicStage;
  nextDueDate: string | null;
  weeklyCompletedCount: number;
  completedStage: "day0" | "day3" | "weekly";
  weeklyNumber: number | null;
  summary: string;
}

export interface FifoChapterCandidate {
  id: string;
  lastMonthlyReviewedAt: Date | string | null;
  completedAt: Date | string | null;
  readyAt?: Date | string | null;
  createdAt: Date | string;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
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
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function isValidDateString(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function isValidTimezone(timeZone: string): boolean {
  if (!timeZone || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function getTodayInTimezone(timeZone: string, now: Date = new Date()): string {
  const safeTz = isValidTimezone(timeZone) ? timeZone : "UTC";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function parseDateUTC(dateStr: string): Date {
  const match = DATE_RE.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0));
}

export function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const d = parseDateUTC(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return formatDateUTC(d);
}

export function diffDays(fromDate: string, toDate: string): number {
  const a = parseDateUTC(fromDate).getTime();
  const b = parseDateUTC(toDate).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function getDayOfWeek(dateStr: string): number {
  return parseDateUTC(dateStr).getUTCDay();
}

export function maxDate(a: string, b: string): string {
  return a >= b ? a : b;
}

export function nextSundayStrictlyAfter(dateStr: string): string {
  const dow = getDayOfWeek(dateStr);
  const offset = dow === 0 ? 7 : 7 - dow;
  return addDays(dateStr, offset);
}

export function nextSundayOnOrAfter(dateStr: string): string {
  const dow = getDayOfWeek(dateStr);
  const offset = dow === 0 ? 0 : 7 - dow;
  return addDays(dateStr, offset);
}

/**
 * Computes the next queue state when a topic's current revision is marked complete.
 * A topic lives in at most one queue at a time:
 *   day0 -> day3 -> weekly (4 completed Sunday revisions) -> solidified
 *
 * If completed on time:
 *   - day0 -> learnedDate + 3 days
 *   - day3 -> first Sunday strictly after day3 due date (avoids double-review when +3d is Sunday)
 *   - weekly -> next Sunday strictly after, repeated until 4 completed Sundays
 *
 * If completed late:
 *   - day0 -> max(learnedDate + 3 days, completedDate + 1 day) so it isn't immediately duplicated today
 *   - day3 / weekly -> first Sunday strictly after completedDate
 */
export function computeNextTopicState(
  topic: TopicScheduleInput,
  completedDate: string,
): TopicScheduleTransition {
  if (topic.stage === "day0") {
    const baseDay3 = addDays(topic.learnedDate, 3);
    const nextDueDate = maxDate(baseDay3, addDays(completedDate, 1));
    return {
      nextStage: "day3",
      nextDueDate,
      weeklyCompletedCount: topic.weeklyCompletedCount,
      completedStage: "day0",
      weeklyNumber: null,
      summary: `Moved to 3-Day queue for ${formatShortDate(nextDueDate)}`,
    };
  }

  if (topic.stage === "day3") {
    const baseDue = topic.nextDueDate ?? addDays(topic.learnedDate, 3);
    const anchor = maxDate(baseDue, completedDate);
    const nextDueDate = nextSundayStrictlyAfter(anchor);
    return {
      nextStage: "weekly",
      nextDueDate,
      weeklyCompletedCount: 0,
      completedStage: "day3",
      weeklyNumber: null,
      summary: `Moved to Sunday queue (1/${WEEKLY_TARGET_REVIEWS}) for ${formatShortDate(nextDueDate)}`,
    };
  }

  if (topic.stage === "weekly") {
    const completedNumber = topic.weeklyCompletedCount + 1;
    if (completedNumber >= WEEKLY_TARGET_REVIEWS) {
      return {
        nextStage: "solidified",
        nextDueDate: null,
        weeklyCompletedCount: WEEKLY_TARGET_REVIEWS,
        completedStage: "weekly",
        weeklyNumber: WEEKLY_TARGET_REVIEWS,
        summary: "Solidified — finished all 4 Sunday revisions",
      };
    }

    const anchor = maxDate(topic.nextDueDate ?? completedDate, completedDate);
    const nextDueDate = nextSundayStrictlyAfter(anchor);
    return {
      nextStage: "weekly",
      nextDueDate,
      weeklyCompletedCount: completedNumber,
      completedStage: "weekly",
      weeklyNumber: completedNumber,
      summary: `Sunday ${completedNumber}/${WEEKLY_TARGET_REVIEWS} done — next on ${formatShortDate(nextDueDate)}`,
    };
  }

  throw new Error("Topic is already solidified.");
}

/**
 * Returns the Monthly Sunday for a given calendar month (1..12):
 * the Sunday strictly nearest to the last day of that month.
 * Because distances to the preceding and following Sunday sum to 7,
 * there is never an equidistant tie (Sun..Wed choose previous/same Sunday;
 * Thu..Sat choose the following Sunday in the start of the next month).
 */
export function getMonthlyCycle(year: number, month: number): MonthlyCycleInfo {
  const lastDay = new Date(Date.UTC(year, month, 0, 12, 0, 0));
  const actualYear = lastDay.getUTCFullYear();
  const actualMonth = lastDay.getUTCMonth() + 1;
  const monthEndDate = formatDateUTC(lastDay);
  const dow = lastDay.getUTCDay();
  const delta = dow <= 3 ? -dow : 7 - dow;
  const cycleDate = addDays(monthEndDate, delta);
  const cycleKey = `${actualYear}-${String(actualMonth).padStart(2, "0")}`;

  return {
    cycleKey,
    cycleDate,
    monthEndDate,
    year: actualYear,
    month: actualMonth,
    label: `${MONTH_NAMES[actualMonth - 1]} ${actualYear}`,
    shortLabel: `${MONTH_SHORT[actualMonth - 1]} ${actualYear}`,
  };
}

export function getMonthlyCyclesInRange(startDate: string, endDate: string): MonthlyCycleInfo[] {
  if (endDate < startDate) return [];
  const start = parseDateUTC(startDate);
  const end = parseDateUTC(endDate);

  let year = start.getUTCFullYear();
  let month = start.getUTCMonth(); // 1 month before (1-based adjustment)
  if (month === 0) {
    year -= 1;
    month = 12;
  }

  const endYear = end.getUTCFullYear();
  const endMonth = end.getUTCMonth() + 2; // 1 month after

  const result: MonthlyCycleInfo[] = [];
  while (year < endYear || (year === endYear && month <= endMonth)) {
    const info = getMonthlyCycle(year, month);
    if (info.cycleDate >= startDate && info.cycleDate <= endDate) {
      result.push(info);
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return result;
}

export function getUpcomingMonthlyCycles(
  today: string,
  releasedKeys: Set<string>,
  count: number,
): MonthlyCycleInfo[] {
  const parsed = parseDateUTC(today);
  let year = parsed.getUTCFullYear();
  let month = parsed.getUTCMonth(); // begin one calendar month back in case its monthly Sunday spills into this month
  if (month === 0) {
    year -= 1;
    month = 12;
  }

  const upcoming: MonthlyCycleInfo[] = [];
  let guard = 0;
  while (upcoming.length < count && guard < count + 36) {
    guard += 1;
    const info = getMonthlyCycle(year, month);
    if (info.cycleDate >= today && !releasedKeys.has(info.cycleKey)) {
      upcoming.push(info);
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return upcoming;
}

function toValidDate(value: Date | string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toEpochMs(value: Date | string | null | undefined): number | null {
  const parsed = toValidDate(value);
  return parsed ? parsed.getTime() : null;
}

/**
 * Evaluates whether a chapter qualifies for Monthly FIFO rotation.
 * A chapter is eligible once it is marked `completed` and has no unsolidified
 * topics remaining (completed chapters with 0 logged topics qualify immediately).
 *
 * When eligible, `readyAt` is max(completedAt, latest topic lastReviewedAt) —
 * the exact instant both completion conditions were satisfied.
 */
export function evaluateChapterMonthlyEligibility(
  chapter: ChapterEligibilityInput,
  chapterTopics: readonly ChapterTopicEligibilityInput[],
  timeZone: string,
  fallbackDate: string,
): ChapterMonthlyEligibility {
  const totalTopics = chapterTopics.length;
  let solidifiedTopics = 0;
  let latestTopicAt: Date | null = null;

  for (const topic of chapterTopics) {
    if (topic.stage === "solidified") {
      solidifiedTopics += 1;
      const reviewedAt = toValidDate(topic.lastReviewedAt);
      if (reviewedAt && (!latestTopicAt || reviewedAt.getTime() > latestTopicAt.getTime())) {
        latestTopicAt = reviewedAt;
      }
    }
  }

  const remainingTopics = totalTopics - solidifiedTopics;
  if (chapter.status !== "completed" || remainingTopics > 0) {
    return {
      eligible: false,
      totalTopics,
      solidifiedTopics,
      remainingTopics,
      readyAt: null,
      readyDate: null,
      latestTopicSolidifiedDate: null,
    };
  }

  const completedAt =
    toValidDate(chapter.completedAt) ?? toValidDate(chapter.createdAt) ?? new Date(0);
  const readyAt =
    latestTopicAt && latestTopicAt.getTime() > completedAt.getTime() ? latestTopicAt : completedAt;
  const completedDate = chapter.completedDate ?? fallbackDate;
  const latestTopicSolidifiedDate = latestTopicAt
    ? getTodayInTimezone(timeZone, latestTopicAt)
    : null;
  const readyDate = latestTopicSolidifiedDate
    ? maxDate(completedDate, latestTopicSolidifiedDate)
    : completedDate;

  return {
    eligible: true,
    totalTopics,
    solidifiedTopics,
    remainingTopics: 0,
    readyAt,
    readyDate,
    latestTopicSolidifiedDate,
  };
}

/**
 * Determines whether an eligible chapter can be dropped into the automatic batch
 * for `cycleDate`. Requires the chapter to be ready on or before `cycleDate`,
 * and—when topics exist with recorded final reviews—strictly before `cycleDate`
 * so a topic's 4th Sunday revision and its chapter's monthly review never occur
 * on the same day.
 */
export function isChapterEligibleForCycle(
  eligibility: ChapterMonthlyEligibility,
  cycleDate: string,
): boolean {
  if (!eligibility.eligible || !eligibility.readyDate) return false;
  if (eligibility.readyDate > cycleDate) return false;
  if (eligibility.latestTopicSolidifiedDate && eligibility.latestTopicSolidifiedDate >= cycleDate) {
    return false;
  }
  return true;
}

/**
 * Strict least-recently-reviewed FIFO ordering for eligible completed chapters:
 * 1. Never-reviewed chapters first
 * 2. Oldest lastMonthlyReviewedAt first
 * 3. Earlier readyAt (falling back to completedAt) first
 * 4. Earlier createdAt first
 * 5. Stable lexical id tie-break
 */
export function sortChaptersForMonthlyFifo<T extends FifoChapterCandidate>(chapters: T[]): T[] {
  return [...chapters].sort((a, b) => {
    const aRev = toEpochMs(a.lastMonthlyReviewedAt);
    const bRev = toEpochMs(b.lastMonthlyReviewedAt);
    if (aRev === null && bRev !== null) return -1;
    if (aRev !== null && bRev === null) return 1;
    if (aRev !== null && bRev !== null && aRev !== bRev) return aRev - bRev;

    const aReady = toEpochMs(a.readyAt) ?? toEpochMs(a.completedAt) ?? toEpochMs(a.createdAt) ?? 0;
    const bReady = toEpochMs(b.readyAt) ?? toEpochMs(b.completedAt) ?? toEpochMs(b.createdAt) ?? 0;
    if (aReady !== bReady) return aReady - bReady;

    const aCreated = toEpochMs(a.createdAt) ?? 0;
    const bCreated = toEpochMs(b.createdAt) ?? 0;
    if (aCreated !== bCreated) return aCreated - bCreated;

    return a.id.localeCompare(b.id);
  });
}

export function selectNextMonthlyBatch<T extends FifoChapterCandidate>(
  eligibleChapters: T[],
  pendingChapterIds: Set<string>,
  batchSize: number,
): T[] {
  const safeSize = Math.max(1, batchSize);
  const available = eligibleChapters.filter((chapter) => !pendingChapterIds.has(chapter.id));
  return sortChaptersForMonthlyFifo(available).slice(0, safeSize);
}

export function formatLongDate(dateStr: string): string {
  const d = parseDateUTC(dateStr);
  return `${WEEKDAY_NAMES[d.getUTCDay()]}, ${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export function formatHeadlineDate(dateStr: string): string {
  const d = parseDateUTC(dateStr);
  return `${WEEKDAY_NAMES[d.getUTCDay()]}, ${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function formatShortDate(dateStr: string, includeYear = false): string {
  const d = parseDateUTC(dateStr);
  const base = `${WEEKDAY_SHORT[d.getUTCDay()]}, ${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
  return includeYear ? `${base}, ${d.getUTCFullYear()}` : base;
}

export function formatCompactDate(dateStr: string, includeYear = false): string {
  const d = parseDateUTC(dateStr);
  const base = `${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
  return includeYear ? `${base}, ${d.getUTCFullYear()}` : base;
}

export function formatRelativeDue(
  dueDate: string,
  today: string,
): { text: string; overdue: boolean; isToday: boolean } {
  const delta = diffDays(today, dueDate);
  if (delta === 0) {
    return { text: "Due today", overdue: false, isToday: true };
  }
  if (delta === -1) {
    return { text: "Pending from yesterday", overdue: true, isToday: false };
  }
  if (delta < -1) {
    return { text: `${Math.abs(delta)}d in queue`, overdue: true, isToday: false };
  }
  if (delta === 1) {
    return { text: "Tomorrow", overdue: false, isToday: false };
  }
  return { text: `In ${delta}d · ${formatCompactDate(dueDate)}`, overdue: false, isToday: false };
}

export function formatTimestampDate(value: string | Date, timeZone: string): string {
  const date = value instanceof Date ? value : new Date(value);
  const safeTz = isValidTimezone(timeZone) ? timeZone : "UTC";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz,
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}
