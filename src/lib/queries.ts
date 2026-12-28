import { and, asc, desc, eq, isNull, lte, gte, count, sql } from "drizzle-orm";
import { calculateProgress, type Progress } from "./progress";
import { getDb } from "@/db";
import {
  chapters,
  monthlyCycles,
  monthlyQueueItems,
  reviewLogs,
  subjects,
  topics,
  type ChapterStatus,
  type ReviewStage,
  type SubjectColorKey,
  type TopicStage,
  type UserRow,
} from "@/db/schema";
import {
  addDays,
  evaluateChapterMonthlyEligibility,
  formatDateUTC,
  getDayOfWeek,
  getMonthlyCyclesInRange,
  getTodayInTimezone,
  getUpcomingMonthlyCycles,
  isChapterEligibleForCycle,
  nextSundayOnOrAfter,
  selectNextMonthlyBatch,
  sortChaptersForMonthlyFifo,
  type ChapterTopicEligibilityInput,
  type MonthlyCycleInfo,
} from "./schedule";

export interface SubjectOptionDTO {
  id: string;
  name: string;
  color: SubjectColorKey;
}

export interface ChapterOptionDTO {
  id: string;
  subjectId: string;
  name: string;
  status: ChapterStatus;
}

export interface QueueTopicDTO {
  id: string;
  title: string;
  notes: string | null;
  learnedDate: string;
  stage: TopicStage;
  nextDueDate: string | null;
  queuedAt: string;
  weeklyCompletedCount: number;
  lastReviewedAt: string | null;
  chapterId: string;
  chapterName: string;
  chapterStatus: ChapterStatus;
  subjectId: string;
  subjectName: string;
  subjectColor: SubjectColorKey;
}

export interface DashboardData {
  today: string;
  timezone: string;
  isSunday: boolean;
  isMonthlySundayToday: boolean;
  nextSunday: string;
  monthlyBatchSize: number;
  nextMonthlyCycle: MonthlyCycleInfo | null;
  counts: {
    day0Pending: number;
    day3Pending: number;
    weeklyPending: number;
    totalTopicPending: number;
    monthlyPending: number;
    monthlyPool: number;
    monthlyWaiting: number;
    completedToday: number;
    loggedToday: number;
    solidifiedTotal: number;
    totalTopics: number;
  };
  queues: {
    day0Pending: QueueTopicDTO[];
    day3Pending: QueueTopicDTO[];
    weeklyPending: QueueTopicDTO[];
    day0Upcoming: QueueTopicDTO[];
    day3Upcoming: QueueTopicDTO[];
    weeklyUpcoming: QueueTopicDTO[];
  };
  subjects: SubjectOptionDTO[];
  chapters: ChapterOptionDTO[];
}

export interface ChapterTopicMiniDTO {
  id: string;
  title: string;
  notes: string | null;
  learnedDate: string;
  stage: TopicStage;
  nextDueDate: string | null;
  weeklyCompletedCount: number;
}

export interface MonthlyPendingItemDTO {
  queueItemId: string;
  cycleKey: string;
  cycleDate: string;
  position: number;
  queuedAt: string;
  chapterId: string;
  chapterName: string;
  chapterNotes: string | null;
  completedDate: string | null;
  monthlyReviewCount: number;
  lastMonthlyReviewedAt: string | null;
  subjectId: string;
  subjectName: string;
  subjectColor: SubjectColorKey;
  topics: ChapterTopicMiniDTO[];
}

export interface MonthlyPoolChapterDTO {
  chapterId: string;
  chapterName: string;
  chapterNotes: string | null;
  completedDate: string | null;
  completedAt: string | null;
  readyDate: string | null;
  readyAt: string | null;
  lastMonthlyReviewedAt: string | null;
  monthlyReviewCount: number;
  subjectId: string;
  subjectName: string;
  subjectColor: SubjectColorKey;
  queueRank: number;
  projectedCycle: MonthlyCycleInfo | null;
  topics: ChapterTopicMiniDTO[];
}

export interface MonthlyWaitingChapterDTO {
  chapterId: string;
  chapterName: string;
  chapterNotes: string | null;
  completedDate: string | null;
  completedAt: string | null;
  monthlyReviewCount: number;
  subjectId: string;
  subjectName: string;
  subjectColor: SubjectColorKey;
  totalTopics: number;
  solidifiedTopics: number;
  remainingTopics: number;
  topics: ChapterTopicMiniDTO[];
}

export interface MonthlyRetiredChapterDTO {
  chapterId: string;
  chapterName: string;
  completedDate: string | null;
  lastMonthlyReviewedAt: string | null;
  monthlyReviewCount: number;
  subjectId: string;
  subjectName: string;
  subjectColor: SubjectColorKey;
  topicCount: number;
}

export interface ReviewLogDTO {
  id: string;
  itemType: "topic" | "chapter";
  stage: ReviewStage;
  weeklyNumber: number | null;
  titleSnapshot: string;
  subjectNameSnapshot: string;
  chapterNameSnapshot: string;
  reviewDate: string;
  completedAt: string;
}

export interface MonthlyPageData {
  today: string;
  timezone: string;
  monthlyBatchSize: number;
  pendingItems: MonthlyPendingItemDTO[];
  rotationPool: MonthlyPoolChapterDTO[];
  waitingChapters: MonthlyWaitingChapterDTO[];
  retiredChapters: MonthlyRetiredChapterDTO[];
  upcomingCycles: MonthlyCycleInfo[];
  recentHistory: ReviewLogDTO[];
}

export interface LibraryChapterDTO {
  id: string;
  subjectId: string;
  name: string;
  notes: string | null;
  status: ChapterStatus;
  completedDate: string | null;
  lastMonthlyReviewedAt: string | null;
  monthlyReviewCount: number;
  isPendingMonthly: boolean;
  isMonthlyEligible: boolean;
  solidifiedTopicCount: number;
  remainingTopicCount: number;
  createdAt: string;
  topics: ChapterTopicMiniDTO[];
}

export interface LibrarySubjectDTO {
  id: string;
  name: string;
  color: SubjectColorKey;
  createdAt: string;
  chapters: LibraryChapterDTO[];
}

export interface LibraryData {
  today: string;
  timezone: string;
  subjects: LibrarySubjectDTO[];
  stats: {
    subjectCount: number;
    chapterCount: number;
    inProgressChapters: number;
    completedChapters: number;
    monthlyReadyChapters: number;
    retiredChapters: number;
    topicCount: number;
    solidifiedTopics: number;
  };
}

export interface ScheduleDayData {
  date: string;
  dueDay0: QueueTopicDTO[];
  dueDay3: QueueTopicDTO[];
  dueWeekly: QueueTopicDTO[];
  learned: QueueTopicDTO[];
  completedLogs: ReviewLogDTO[];
  monthlyCycle: MonthlyCycleInfo | null;
}

export interface ScheduleData {
  today: string;
  timezone: string;
  year: number;
  month: number; // 1..12
  gridStart: string;
  gridEnd: string;
  days: Record<string, ScheduleDayData>;
  upcomingMonthlyCycles: Array<MonthlyCycleInfo & { released: boolean; pulledEarly: boolean }>;
  recentLogs: ReviewLogDTO[];
}

export interface ObservatoryData {
  today: string;
  subjects: SubjectOptionDTO[];
  chapters: ChapterOptionDTO[];
  progress: Progress;
  topicPending: number;
  monthlyPending: number;
}

function compareTopicsFifo(a: QueueTopicDTO, b: QueueTopicDTO): number {
  const aDue = a.nextDueDate ?? "9999-12-31";
  const bDue = b.nextDueDate ?? "9999-12-31";
  if (aDue !== bDue) return aDue.localeCompare(bDue);
  if (a.queuedAt !== b.queuedAt) return a.queuedAt.localeCompare(b.queuedAt);
  return a.id.localeCompare(b.id);
}

function groupTopicEligibilityByChapter(
  rows: Array<{ chapterId: string; stage: TopicStage; lastReviewedAt: Date | null }>,
): Map<string, ChapterTopicEligibilityInput[]> {
  const map = new Map<string, ChapterTopicEligibilityInput[]>();
  for (const row of rows) {
    const entry: ChapterTopicEligibilityInput = {
      stage: row.stage,
      lastReviewedAt: row.lastReviewedAt,
    };
    const list = map.get(row.chapterId);
    if (list) list.push(entry);
    else map.set(row.chapterId, [entry]);
  }
  return map;
}

// Both release paths run in a transaction. Issue reads in order on its single pg client.
async function getRotationRows(tx: Pick<ReturnType<typeof getDb>, "select">, userId: string) {
  const completedChapters = await tx
    .select()
    .from(chapters)
    .where(and(eq(chapters.userId, userId), eq(chapters.status, "completed")));
  const topicRows = await tx
    .select({
      chapterId: topics.chapterId,
      stage: topics.stage,
      lastReviewedAt: topics.lastReviewedAt,
    })
    .from(topics)
    .where(eq(topics.userId, userId));
  const pendingRows = await tx
    .select({ chapterId: monthlyQueueItems.chapterId })
    .from(monthlyQueueItems)
    .where(and(eq(monthlyQueueItems.userId, userId), eq(monthlyQueueItems.status, "pending")));
  return { completedChapters, topicRows, pendingRows };
}

/**
 * Releases any due Monthly Sunday chapter batches on or before `today` (since `user.createdDate`).
 * - Idempotent across concurrent requests via unique (user_id, cycle_key).
 * - Only considers chapters marked completed whose topics have all solidified (0-topic chapters qualify immediately).
 * - Requires completion on or before the cycle's Monthly Sunday and the last topic's 4th Sunday review strictly before it.
 * - Excludes any chapter already sitting pending in the monthly queue so duplicates never occur.
 * - Strict least-recently-reviewed FIFO ordering (by qualification time for never-reviewed chapters).
 */
export async function syncMonthlyCyclesForUser(user: UserRow, today: string): Promise<void> {
  const dueCycles = getMonthlyCyclesInRange(user.createdDate, today);
  if (dueCycles.length === 0) return;

  const db = getDb();
  const existing = await db
    .select({ cycleKey: monthlyCycles.cycleKey })
    .from(monthlyCycles)
    .where(eq(monthlyCycles.userId, user.id));

  const existingKeys = new Set(existing.map((row) => row.cycleKey));
  const missing = dueCycles.filter((cycle) => !existingKeys.has(cycle.cycleKey));
  if (missing.length === 0) return;

  await db.transaction(async (tx) => {
    const { completedChapters, topicRows, pendingRows } = await getRotationRows(tx, user.id);
    const topicsByChapter = groupTopicEligibilityByChapter(topicRows);
    const evaluatedCompleted = completedChapters.map((chapter) => ({
      chapter,
      eligibility: evaluateChapterMonthlyEligibility(
        chapter,
        topicsByChapter.get(chapter.id) ?? [],
        user.timezone,
        user.createdDate,
      ),
    }));
    const pendingIds = new Set(pendingRows.map((row) => row.chapterId));

    for (const cycle of missing) {
      const inserted = await tx
        .insert(monthlyCycles)
        .values({
          userId: user.id,
          cycleKey: cycle.cycleKey,
          cycleDate: cycle.cycleDate,
          pulledEarly: false,
        })
        .onConflictDoNothing({
          target: [monthlyCycles.userId, monthlyCycles.cycleKey],
        })
        .returning();

      const createdCycle = inserted[0];
      if (!createdCycle) continue;

      const eligible = evaluatedCompleted
        .filter((entry) => isChapterEligibleForCycle(entry.eligibility, cycle.cycleDate))
        .map((entry) => ({
          ...entry.chapter,
          readyAt: entry.eligibility.readyAt,
        }));
      const chosen = selectNextMonthlyBatch(eligible, pendingIds, user.monthlyBatchSize);

      if (chosen.length > 0) {
        await tx.insert(monthlyQueueItems).values(
          chosen.map((chapter, index) => ({
            userId: user.id,
            cycleId: createdCycle.id,
            chapterId: chapter.id,
            cycleKey: cycle.cycleKey,
            cycleDate: cycle.cycleDate,
            position: index + 1,
            status: "pending" as const,
          })),
        );
        for (const chapter of chosen) {
          pendingIds.add(chapter.id);
        }
      }
    }
  });
}

export async function pullNextMonthlyBatchEarly(
  user: UserRow,
): Promise<{ ok: true; cycle: MonthlyCycleInfo; addedCount: number } | { ok: false; error: string }> {
  const today = getTodayInTimezone(user.timezone);
  await syncMonthlyCyclesForUser(user, today);

  const db = getDb();
  return db.transaction(async (tx) => {
    const existingCycles = await tx
      .select({ cycleKey: monthlyCycles.cycleKey })
      .from(monthlyCycles)
      .where(eq(monthlyCycles.userId, user.id));
    const releasedKeys = new Set(existingCycles.map((c) => c.cycleKey));
    const nextCycle = getUpcomingMonthlyCycles(today, releasedKeys, 1)[0];

    if (!nextCycle) {
      return { ok: false, error: "No upcoming monthly cycle could be calculated." };
    }

    const { completedChapters, topicRows, pendingRows } = await getRotationRows(tx, user.id);
    const topicsByChapter = groupTopicEligibilityByChapter(topicRows);
    const pendingIds = new Set(pendingRows.map((row) => row.chapterId));
    const eligibleChapters: Array<typeof chapters.$inferSelect & { readyAt: Date | null }> = [];
    let waitingCount = 0;

    for (const chapter of completedChapters) {
      const eligibility = evaluateChapterMonthlyEligibility(
        chapter,
        topicsByChapter.get(chapter.id) ?? [],
        user.timezone,
        user.createdDate,
      );
      if (eligibility.eligible) {
        eligibleChapters.push({ ...chapter, readyAt: eligibility.readyAt });
      } else if (!pendingIds.has(chapter.id)) {
        waitingCount += 1;
      }
    }

    const chosen = selectNextMonthlyBatch(eligibleChapters, pendingIds, user.monthlyBatchSize);
    if (chosen.length === 0) {
      return {
        ok: false,
        error:
          waitingCount > 0
            ? `${waitingCount} completed chapter${
                waitingCount === 1 ? " is" : "s are"
              } still finishing weekly topic revisions before entering monthly rotation.`
            : "No completed chapters are waiting outside your active monthly queue.",
      };
    }

    const inserted = await tx
      .insert(monthlyCycles)
      .values({
        userId: user.id,
        cycleKey: nextCycle.cycleKey,
        cycleDate: nextCycle.cycleDate,
        pulledEarly: true,
      })
      .onConflictDoNothing({
        target: [monthlyCycles.userId, monthlyCycles.cycleKey],
      })
      .returning();

    const createdCycle = inserted[0];
    if (!createdCycle) {
      return { ok: false, error: "That monthly batch was already pulled." };
    }

    await tx.insert(monthlyQueueItems).values(
      chosen.map((chapter, index) => ({
        userId: user.id,
        cycleId: createdCycle.id,
        chapterId: chapter.id,
        cycleKey: nextCycle.cycleKey,
        cycleDate: nextCycle.cycleDate,
        position: index + 1,
        status: "pending" as const,
      })),
    );

    return { ok: true, cycle: nextCycle, addedCount: chosen.length };
  });
}

export async function getObservatoryData(user: UserRow): Promise<ObservatoryData> {
  const today = getTodayInTimezone(user.timezone);
  await syncMonthlyCyclesForUser(user, today);

  const db = getDb();
  const [subjectOptions, chapterOptions, topicRows, pending, logs] = await Promise.all([
    db
      .select({ id: subjects.id, name: subjects.name, color: subjects.color })
      .from(subjects)
      .where(eq(subjects.userId, user.id))
      .orderBy(asc(subjects.name)),
    db
      .select({
        id: chapters.id,
        subjectId: chapters.subjectId,
        name: chapters.name,
        status: chapters.status,
      })
      .from(chapters)
      .where(eq(chapters.userId, user.id))
      .orderBy(asc(chapters.name)),
    db
      .select({
        chapterId: topics.chapterId,
        stage: topics.stage,
        due: topics.nextDueDate,
        queued: sql<string>`(${topics.queuedAt} AT TIME ZONE ${user.timezone})::date::text`,
      })
      .from(topics)
      .where(eq(topics.userId, user.id)),
    db
      .select({ chapterId: monthlyQueueItems.chapterId })
      .from(monthlyQueueItems)
      .where(and(eq(monthlyQueueItems.userId, user.id), eq(monthlyQueueItems.status, "pending"))),
    db
      .select({
        stage: reviewLogs.stage,
        weeklyNumber: reviewLogs.weeklyNumber,
        reviewDate: reviewLogs.reviewDate,
        due: sql<string | null>`${reviewLogs.previousState}->>'nextDueDate'`,
        queued: sql<
          string | null
        >`((${reviewLogs.previousState}->>'queuedAt')::timestamptz AT TIME ZONE ${user.timezone})::date::text`,
      })
      .from(reviewLogs)
      .where(and(eq(reviewLogs.userId, user.id), isNull(reviewLogs.undoneAt))),
  ]);
  const unfinished = new Set(topicRows.filter((t) => t.stage !== "solidified").map((t) => t.chapterId));
  const active = new Set(pending.map((p) => p.chapterId));
  const ready = chapterOptions.filter(
    (c) => c.status === "completed" && (!unfinished.has(c.id) || active.has(c.id)),
  );
  const due = topicRows.filter((t) => t.due && t.due <= today);
  return {
    today,
    subjects: subjectOptions,
    chapters: chapterOptions,
    topicPending: due.length,
    monthlyPending: pending.length,
    progress: calculateProgress(today, logs, due, topicRows.length, ready.length),
  };
}

export async function getDashboardData(user: UserRow): Promise<DashboardData> {
  const today = getTodayInTimezone(user.timezone);
  await syncMonthlyCyclesForUser(user, today);

  const db = getDb();
  const [subjectRows, chapterRows, topicRows, pendingMonthlyRows, cycleRows, todayLogsRes] =
    await Promise.all([
      db
        .select()
        .from(subjects)
        .where(eq(subjects.userId, user.id))
        .orderBy(asc(subjects.name)),
      db
        .select()
        .from(chapters)
        .where(eq(chapters.userId, user.id))
        .orderBy(asc(chapters.name)),
      db.select().from(topics).where(eq(topics.userId, user.id)),
      db
        .select({ chapterId: monthlyQueueItems.chapterId })
        .from(monthlyQueueItems)
        .where(and(eq(monthlyQueueItems.userId, user.id), eq(monthlyQueueItems.status, "pending"))),
      db.select().from(monthlyCycles).where(eq(monthlyCycles.userId, user.id)),
      db
        .select({ value: count() })
        .from(reviewLogs)
        .where(
          and(
            eq(reviewLogs.userId, user.id),
            eq(reviewLogs.reviewDate, today),
            isNull(reviewLogs.undoneAt),
          ),
        ),
    ]);

  const subjectMap = new Map(subjectRows.map((s) => [s.id, s]));
  const chapterMap = new Map(chapterRows.map((c) => [c.id, c]));

  const day0Pending: QueueTopicDTO[] = [];
  const day3Pending: QueueTopicDTO[] = [];
  const weeklyPending: QueueTopicDTO[] = [];
  const day0Upcoming: QueueTopicDTO[] = [];
  const day3Upcoming: QueueTopicDTO[] = [];
  const weeklyUpcoming: QueueTopicDTO[] = [];
  let solidifiedTotal = 0;
  let loggedToday = 0;

  for (const row of topicRows) {
    if (row.learnedDate === today) loggedToday += 1;
    if (row.stage === "solidified") {
      solidifiedTotal += 1;
      continue;
    }
    const chapter = chapterMap.get(row.chapterId);
    const subject = chapter ? subjectMap.get(chapter.subjectId) : undefined;
    if (!chapter || !subject) continue;

    const dto: QueueTopicDTO = {
      id: row.id,
      title: row.title,
      notes: row.notes,
      learnedDate: row.learnedDate,
      stage: row.stage,
      nextDueDate: row.nextDueDate,
      queuedAt: row.queuedAt.toISOString(),
      weeklyCompletedCount: row.weeklyCompletedCount,
      lastReviewedAt: row.lastReviewedAt ? row.lastReviewedAt.toISOString() : null,
      chapterId: chapter.id,
      chapterName: chapter.name,
      chapterStatus: chapter.status,
      subjectId: subject.id,
      subjectName: subject.name,
      subjectColor: subject.color,
    };

    const isDue = row.nextDueDate !== null && row.nextDueDate <= today;
    if (row.stage === "day0") {
      (isDue ? day0Pending : day0Upcoming).push(dto);
    } else if (row.stage === "day3") {
      (isDue ? day3Pending : day3Upcoming).push(dto);
    } else if (row.stage === "weekly") {
      (isDue ? weeklyPending : weeklyUpcoming).push(dto);
    }
  }

  day0Pending.sort(compareTopicsFifo);
  day3Pending.sort(compareTopicsFifo);
  weeklyPending.sort(compareTopicsFifo);
  day0Upcoming.sort(compareTopicsFifo);
  day3Upcoming.sort(compareTopicsFifo);
  weeklyUpcoming.sort(compareTopicsFifo);

  const pendingMonthlyIds = new Set(pendingMonthlyRows.map((r) => r.chapterId));
  const eligibilityTopicsByChapter = groupTopicEligibilityByChapter(topicRows);
  let monthlyPool = 0;
  let monthlyWaiting = 0;
  for (const chapter of chapterRows) {
    if (chapter.status !== "completed" || pendingMonthlyIds.has(chapter.id)) continue;
    const eligibility = evaluateChapterMonthlyEligibility(
      chapter,
      eligibilityTopicsByChapter.get(chapter.id) ?? [],
      user.timezone,
      user.createdDate,
    );
    if (eligibility.eligible) monthlyPool += 1;
    else monthlyWaiting += 1;
  }
  const releasedKeys = new Set(cycleRows.map((c) => c.cycleKey));
  const nextMonthlyCycle = getUpcomingMonthlyCycles(today, releasedKeys, 1)[0] ?? null;
  const isMonthlySundayToday =
    cycleRows.some((c) => c.cycleDate === today) || nextMonthlyCycle?.cycleDate === today;

  return {
    today,
    timezone: user.timezone,
    isSunday: getDayOfWeek(today) === 0,
    isMonthlySundayToday,
    nextSunday: nextSundayOnOrAfter(today),
    monthlyBatchSize: user.monthlyBatchSize,
    nextMonthlyCycle,
    counts: {
      day0Pending: day0Pending.length,
      day3Pending: day3Pending.length,
      weeklyPending: weeklyPending.length,
      totalTopicPending: day0Pending.length + day3Pending.length + weeklyPending.length,
      monthlyPending: pendingMonthlyRows.length,
      monthlyPool,
      monthlyWaiting,
      completedToday: Number(todayLogsRes[0]?.value ?? 0),
      loggedToday,
      solidifiedTotal,
      totalTopics: topicRows.length,
    },
    queues: {
      day0Pending,
      day3Pending,
      weeklyPending,
      day0Upcoming,
      day3Upcoming,
      weeklyUpcoming,
    },
    subjects: subjectRows.map((s) => ({ id: s.id, name: s.name, color: s.color })),
    chapters: chapterRows.map((c) => ({
      id: c.id,
      subjectId: c.subjectId,
      name: c.name,
      status: c.status,
    })),
  };
}

export async function getMonthlyPageData(user: UserRow): Promise<MonthlyPageData> {
  const today = getTodayInTimezone(user.timezone);
  await syncMonthlyCyclesForUser(user, today);

  const db = getDb();
  const [subjectRows, chapterRows, topicRows, pendingRows, cycleRows, historyRows] =
    await Promise.all([
      db.select().from(subjects).where(eq(subjects.userId, user.id)),
      db.select().from(chapters).where(eq(chapters.userId, user.id)),
      db
        .select()
        .from(topics)
        .where(eq(topics.userId, user.id))
        .orderBy(asc(topics.learnedDate), asc(topics.createdAt)),
      db
        .select()
        .from(monthlyQueueItems)
        .where(and(eq(monthlyQueueItems.userId, user.id), eq(monthlyQueueItems.status, "pending")))
        .orderBy(
          asc(monthlyQueueItems.cycleDate),
          asc(monthlyQueueItems.position),
          asc(monthlyQueueItems.queuedAt),
          asc(monthlyQueueItems.id),
        ),
      db.select().from(monthlyCycles).where(eq(monthlyCycles.userId, user.id)),
      db
        .select()
        .from(reviewLogs)
        .where(
          and(
            eq(reviewLogs.userId, user.id),
            eq(reviewLogs.stage, "monthly"),
            isNull(reviewLogs.undoneAt),
          ),
        )
        .orderBy(desc(reviewLogs.completedAt))
        .limit(30),
    ]);

  const subjectMap = new Map(subjectRows.map((s) => [s.id, s]));
  const chapterMap = new Map(chapterRows.map((c) => [c.id, c]));
  const topicsByChapter = new Map<string, ChapterTopicMiniDTO[]>();

  for (const row of topicRows) {
    const list = topicsByChapter.get(row.chapterId) ?? [];
    list.push({
      id: row.id,
      title: row.title,
      notes: row.notes,
      learnedDate: row.learnedDate,
      stage: row.stage,
      nextDueDate: row.nextDueDate,
      weeklyCompletedCount: row.weeklyCompletedCount,
    });
    topicsByChapter.set(row.chapterId, list);
  }

  const pendingItems: MonthlyPendingItemDTO[] = [];
  const pendingChapterIds = new Set<string>();

  for (const row of pendingRows) {
    const chapter = chapterMap.get(row.chapterId);
    const subject = chapter ? subjectMap.get(chapter.subjectId) : undefined;
    if (!chapter || !subject) continue;
    pendingChapterIds.add(chapter.id);
    pendingItems.push({
      queueItemId: row.id,
      cycleKey: row.cycleKey,
      cycleDate: row.cycleDate,
      position: row.position,
      queuedAt: row.queuedAt.toISOString(),
      chapterId: chapter.id,
      chapterName: chapter.name,
      chapterNotes: chapter.notes,
      completedDate: chapter.completedDate,
      monthlyReviewCount: chapter.monthlyReviewCount,
      lastMonthlyReviewedAt: chapter.lastMonthlyReviewedAt
        ? chapter.lastMonthlyReviewedAt.toISOString()
        : null,
      subjectId: subject.id,
      subjectName: subject.name,
      subjectColor: subject.color,
      topics: topicsByChapter.get(chapter.id) ?? [],
    });
  }

  const eligibilityTopicsByChapter = groupTopicEligibilityByChapter(topicRows);
  const eligibleCandidates: Array<{
    id: string;
    lastMonthlyReviewedAt: Date | null;
    completedAt: Date | null;
    readyAt: Date | null;
    readyDate: string | null;
    createdAt: Date;
    chapter: typeof chapters.$inferSelect;
  }> = [];
  const waitingEntries: Array<{
    chapter: typeof chapters.$inferSelect;
    totalTopics: number;
    solidifiedTopics: number;
    remainingTopics: number;
  }> = [];

  for (const chapter of chapterRows) {
    if (chapter.status !== "completed" || pendingChapterIds.has(chapter.id)) continue;
    const eligibility = evaluateChapterMonthlyEligibility(
      chapter,
      eligibilityTopicsByChapter.get(chapter.id) ?? [],
      user.timezone,
      user.createdDate,
    );
    if (eligibility.eligible) {
      eligibleCandidates.push({
        id: chapter.id,
        lastMonthlyReviewedAt: chapter.lastMonthlyReviewedAt,
        completedAt: chapter.completedAt,
        readyAt: eligibility.readyAt,
        readyDate: eligibility.readyDate,
        createdAt: chapter.createdAt,
        chapter,
      });
    } else {
      waitingEntries.push({
        chapter,
        totalTopics: eligibility.totalTopics,
        solidifiedTopics: eligibility.solidifiedTopics,
        remainingTopics: eligibility.remainingTopics,
      });
    }
  }

  const completedNotPending = sortChaptersForMonthlyFifo(eligibleCandidates);
  waitingEntries.sort((a, b) => {
    const aTime = (a.chapter.completedAt ?? a.chapter.createdAt).getTime();
    const bTime = (b.chapter.completedAt ?? b.chapter.createdAt).getTime();
    if (aTime !== bTime) return aTime - bTime;
    return a.chapter.id.localeCompare(b.chapter.id);
  });

  const releasedKeys = new Set(cycleRows.map((c) => c.cycleKey));
  const neededCycles = Math.max(6, Math.ceil(completedNotPending.length / user.monthlyBatchSize) + 1);
  const upcomingCycles = getUpcomingMonthlyCycles(today, releasedKeys, neededCycles);

  const rotationPool: MonthlyPoolChapterDTO[] = [];
  for (let i = 0; i < completedNotPending.length; i += 1) {
    const entry = completedNotPending[i];
    const chapter = entry.chapter;
    const subject = subjectMap.get(chapter.subjectId);
    if (!subject) continue;
    const cycleIndex = Math.floor(i / user.monthlyBatchSize);
    rotationPool.push({
      chapterId: chapter.id,
      chapterName: chapter.name,
      chapterNotes: chapter.notes,
      completedDate: chapter.completedDate,
      completedAt: chapter.completedAt ? chapter.completedAt.toISOString() : null,
      readyDate: entry.readyDate,
      readyAt: entry.readyAt ? entry.readyAt.toISOString() : null,
      lastMonthlyReviewedAt: chapter.lastMonthlyReviewedAt
        ? chapter.lastMonthlyReviewedAt.toISOString()
        : null,
      monthlyReviewCount: chapter.monthlyReviewCount,
      subjectId: subject.id,
      subjectName: subject.name,
      subjectColor: subject.color,
      queueRank: i + 1,
      projectedCycle: upcomingCycles[cycleIndex] ?? null,
      topics: topicsByChapter.get(chapter.id) ?? [],
    });
  }

  const waitingChapters: MonthlyWaitingChapterDTO[] = [];
  for (const entry of waitingEntries) {
    const { chapter } = entry;
    const subject = subjectMap.get(chapter.subjectId);
    if (!subject) continue;
    waitingChapters.push({
      chapterId: chapter.id,
      chapterName: chapter.name,
      chapterNotes: chapter.notes,
      completedDate: chapter.completedDate,
      completedAt: chapter.completedAt ? chapter.completedAt.toISOString() : null,
      monthlyReviewCount: chapter.monthlyReviewCount,
      subjectId: subject.id,
      subjectName: subject.name,
      subjectColor: subject.color,
      totalTopics: entry.totalTopics,
      solidifiedTopics: entry.solidifiedTopics,
      remainingTopics: entry.remainingTopics,
      topics: topicsByChapter.get(chapter.id) ?? [],
    });
  }

  const retiredChapters: MonthlyRetiredChapterDTO[] = chapterRows
    .filter((c) => c.status === "retired")
    .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0))
    .map((chapter) => {
      const subject = subjectMap.get(chapter.subjectId);
      return {
        chapterId: chapter.id,
        chapterName: chapter.name,
        completedDate: chapter.completedDate,
        lastMonthlyReviewedAt: chapter.lastMonthlyReviewedAt
          ? chapter.lastMonthlyReviewedAt.toISOString()
          : null,
        monthlyReviewCount: chapter.monthlyReviewCount,
        subjectId: chapter.subjectId,
        subjectName: subject?.name ?? "Unknown",
        subjectColor: subject?.color ?? "slate",
        topicCount: topicsByChapter.get(chapter.id)?.length ?? 0,
      };
    });

  return {
    today,
    timezone: user.timezone,
    monthlyBatchSize: user.monthlyBatchSize,
    pendingItems,
    rotationPool,
    waitingChapters,
    retiredChapters,
    upcomingCycles: upcomingCycles.slice(0, 6),
    recentHistory: historyRows.map(toReviewLogDTO),
  };
}

export async function getLibraryData(user: UserRow): Promise<LibraryData> {
  const today = getTodayInTimezone(user.timezone);
  const db = getDb();

  const [subjectRows, chapterRows, topicRows, pendingMonthlyRows] = await Promise.all([
    db.select().from(subjects).where(eq(subjects.userId, user.id)).orderBy(asc(subjects.name)),
    db
      .select()
      .from(chapters)
      .where(eq(chapters.userId, user.id))
      .orderBy(desc(chapters.createdAt)),
    db
      .select()
      .from(topics)
      .where(eq(topics.userId, user.id))
      .orderBy(desc(topics.learnedDate), desc(topics.createdAt)),
    db
      .select({ chapterId: monthlyQueueItems.chapterId })
      .from(monthlyQueueItems)
      .where(and(eq(monthlyQueueItems.userId, user.id), eq(monthlyQueueItems.status, "pending"))),
  ]);

  const pendingSet = new Set(pendingMonthlyRows.map((r) => r.chapterId));
  const topicsByChapter = new Map<string, ChapterTopicMiniDTO[]>();
  let solidifiedTopics = 0;

  for (const t of topicRows) {
    if (t.stage === "solidified") solidifiedTopics += 1;
    const list = topicsByChapter.get(t.chapterId) ?? [];
    list.push({
      id: t.id,
      title: t.title,
      notes: t.notes,
      learnedDate: t.learnedDate,
      stage: t.stage,
      nextDueDate: t.nextDueDate,
      weeklyCompletedCount: t.weeklyCompletedCount,
    });
    topicsByChapter.set(t.chapterId, list);
  }

  const statusOrder: Record<ChapterStatus, number> = {
    in_progress: 0,
    completed: 1,
    retired: 2,
  };

  const eligibilityTopicsByChapter = groupTopicEligibilityByChapter(topicRows);
  const chaptersBySubject = new Map<string, LibraryChapterDTO[]>();
  let inProgressChapters = 0;
  let completedChapters = 0;
  let monthlyReadyChapters = 0;
  let retiredChapters = 0;

  for (const c of chapterRows) {
    const isPendingMonthly = pendingSet.has(c.id);
    const eligibility = evaluateChapterMonthlyEligibility(
      c,
      eligibilityTopicsByChapter.get(c.id) ?? [],
      user.timezone,
      user.createdDate,
    );

    if (c.status === "in_progress") inProgressChapters += 1;
    else if (c.status === "completed") {
      completedChapters += 1;
      if (eligibility.eligible || isPendingMonthly) monthlyReadyChapters += 1;
    } else {
      retiredChapters += 1;
    }

    const list = chaptersBySubject.get(c.subjectId) ?? [];
    list.push({
      id: c.id,
      subjectId: c.subjectId,
      name: c.name,
      notes: c.notes,
      status: c.status,
      completedDate: c.completedDate,
      lastMonthlyReviewedAt: c.lastMonthlyReviewedAt
        ? c.lastMonthlyReviewedAt.toISOString()
        : null,
      monthlyReviewCount: c.monthlyReviewCount,
      isPendingMonthly,
      isMonthlyEligible: eligibility.eligible,
      solidifiedTopicCount: eligibility.solidifiedTopics,
      remainingTopicCount: eligibility.remainingTopics,
      createdAt: c.createdAt.toISOString(),
      topics: topicsByChapter.get(c.id) ?? [],
    });
    chaptersBySubject.set(c.subjectId, list);
  }

  for (const list of chaptersBySubject.values()) {
    list.sort((a, b) => {
      if (statusOrder[a.status] !== statusOrder[b.status]) {
        return statusOrder[a.status] - statusOrder[b.status];
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  return {
    today,
    timezone: user.timezone,
    subjects: subjectRows.map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      createdAt: s.createdAt.toISOString(),
      chapters: chaptersBySubject.get(s.id) ?? [],
    })),
    stats: {
      subjectCount: subjectRows.length,
      chapterCount: chapterRows.length,
      inProgressChapters,
      completedChapters,
      monthlyReadyChapters,
      retiredChapters,
      topicCount: topicRows.length,
      solidifiedTopics,
    },
  };
}

export async function getScheduleData(
  user: UserRow,
  rawYear?: number,
  rawMonth?: number,
): Promise<ScheduleData> {
  const today = getTodayInTimezone(user.timezone);
  await syncMonthlyCyclesForUser(user, today);

  const [todayYear, todayMonth] = today.split("-").map(Number);
  const year = rawYear && rawYear >= 2000 && rawYear <= 2100 ? rawYear : todayYear;
  const month = rawMonth && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : todayMonth;

  const firstOfMonth = formatDateUTC(new Date(Date.UTC(year, month - 1, 1, 12, 0, 0)));
  const startDow = getDayOfWeek(firstOfMonth);
  const gridStart = addDays(firstOfMonth, -startDow);
  const gridEnd = addDays(gridStart, 41); // 6-week calendar matrix

  const db = getDb();
  const [subjectRows, chapterRows, topicRows, rangeLogs, recentLogs, cycleRows] = await Promise.all([
    db.select().from(subjects).where(eq(subjects.userId, user.id)),
    db.select().from(chapters).where(eq(chapters.userId, user.id)),
    db.select().from(topics).where(eq(topics.userId, user.id)),
    db
      .select()
      .from(reviewLogs)
      .where(
        and(
          eq(reviewLogs.userId, user.id),
          isNull(reviewLogs.undoneAt),
          gte(reviewLogs.reviewDate, gridStart),
          lte(reviewLogs.reviewDate, gridEnd),
        ),
      )
      .orderBy(desc(reviewLogs.completedAt)),
    db
      .select()
      .from(reviewLogs)
      .where(and(eq(reviewLogs.userId, user.id), isNull(reviewLogs.undoneAt)))
      .orderBy(desc(reviewLogs.completedAt))
      .limit(20),
    db.select().from(monthlyCycles).where(eq(monthlyCycles.userId, user.id)),
  ]);

  const subjectMap = new Map(subjectRows.map((s) => [s.id, s]));
  const chapterMap = new Map(chapterRows.map((c) => [c.id, c]));
  const rangeMonthly = getMonthlyCyclesInRange(gridStart, gridEnd);
  const monthlyByDate = new Map(rangeMonthly.map((m) => [m.cycleDate, m]));

  const days: Record<string, ScheduleDayData> = {};
  for (let i = 0; i < 42; i += 1) {
    const date = addDays(gridStart, i);
    days[date] = {
      date,
      dueDay0: [],
      dueDay3: [],
      dueWeekly: [],
      learned: [],
      completedLogs: [],
      monthlyCycle: monthlyByDate.get(date) ?? null,
    };
  }

  for (const row of topicRows) {
    const chapter = chapterMap.get(row.chapterId);
    const subject = chapter ? subjectMap.get(chapter.subjectId) : undefined;
    if (!chapter || !subject) continue;

    const dto: QueueTopicDTO = {
      id: row.id,
      title: row.title,
      notes: row.notes,
      learnedDate: row.learnedDate,
      stage: row.stage,
      nextDueDate: row.nextDueDate,
      queuedAt: row.queuedAt.toISOString(),
      weeklyCompletedCount: row.weeklyCompletedCount,
      lastReviewedAt: row.lastReviewedAt ? row.lastReviewedAt.toISOString() : null,
      chapterId: chapter.id,
      chapterName: chapter.name,
      chapterStatus: chapter.status,
      subjectId: subject.id,
      subjectName: subject.name,
      subjectColor: subject.color,
    };

    if (days[row.learnedDate]) {
      days[row.learnedDate].learned.push(dto);
    }

    if (row.nextDueDate && days[row.nextDueDate]) {
      if (row.stage === "day0") days[row.nextDueDate].dueDay0.push(dto);
      else if (row.stage === "day3") days[row.nextDueDate].dueDay3.push(dto);
      else if (row.stage === "weekly") days[row.nextDueDate].dueWeekly.push(dto);
    }
  }

  for (const log of rangeLogs) {
    if (days[log.reviewDate]) {
      days[log.reviewDate].completedLogs.push(toReviewLogDTO(log));
    }
  }

  const releasedMap = new Map(cycleRows.map((c) => [c.cycleKey, c]));
  const rawUpcoming = getUpcomingMonthlyCycles(today, new Set(), 6);
  const upcomingMonthlyCycles = rawUpcoming.map((c) => {
    const record = releasedMap.get(c.cycleKey);
    return {
      ...c,
      released: Boolean(record),
      pulledEarly: Boolean(record?.pulledEarly),
    };
  });

  return {
    today,
    timezone: user.timezone,
    year,
    month,
    gridStart,
    gridEnd,
    days,
    upcomingMonthlyCycles,
    recentLogs: recentLogs.map(toReviewLogDTO),
  };
}

function toReviewLogDTO(row: typeof reviewLogs.$inferSelect): ReviewLogDTO {
  return {
    id: row.id,
    itemType: row.itemType,
    stage: row.stage,
    weeklyNumber: row.weeklyNumber,
    titleSnapshot: row.titleSnapshot,
    subjectNameSnapshot: row.subjectNameSnapshot,
    chapterNameSnapshot: row.chapterNameSnapshot,
    reviewDate: row.reviewDate,
    completedAt: row.completedAt.toISOString(),
  };
}
