import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeNextTopicState,
  evaluateChapterMonthlyEligibility,
  getMonthlyCycle,
  getMonthlyCyclesInRange,
  getUpcomingMonthlyCycles,
  isChapterEligibleForCycle,
  isValidDateString,
  nextSundayStrictlyAfter,
  selectNextMonthlyBatch,
} from "./schedule.ts";

describe("date helpers", () => {
  it("validates calendar date strings strictly", () => {
    assert.equal(isValidDateString("2026-12-10"), true);
    assert.equal(isValidDateString("2024-02-29"), true);
    assert.equal(isValidDateString("2026-02-29"), false);
    assert.equal(isValidDateString("2026-13-01"), false);
    assert.equal(isValidDateString("12-10-2026"), false);
  });

  it("finds next Sunday strictly after any weekday", () => {
    assert.equal(nextSundayStrictlyAfter("2026-12-10"), "2026-12-13"); // Thu -> Sun
    assert.equal(nextSundayStrictlyAfter("2026-12-12"), "2026-12-13"); // Sat -> Sun
    assert.equal(nextSundayStrictlyAfter("2026-12-13"), "2026-12-20"); // Sun -> next Sun
    assert.equal(nextSundayStrictlyAfter("2026-12-14"), "2026-12-20"); // Mon -> Sun
  });
});

describe("topic progression cadence", () => {
  it("follows exact Day 0 -> +3 days -> 4 Sundays -> Solidified when completed on time", () => {
    const s1 = computeNextTopicState(
      { learnedDate: "2026-12-07", stage: "day0", nextDueDate: "2026-12-07", weeklyCompletedCount: 0 },
      "2026-12-07",
    );
    assert.equal(s1.nextStage, "day3");
    assert.equal(s1.nextDueDate, "2026-12-10");

    const s2 = computeNextTopicState(
      { learnedDate: "2026-12-07", stage: "day3", nextDueDate: "2026-12-10", weeklyCompletedCount: 0 },
      "2026-12-10",
    );
    assert.equal(s2.nextStage, "weekly");
    assert.equal(s2.nextDueDate, "2026-12-13");
    assert.equal(s2.weeklyCompletedCount, 0);

    const w1 = computeNextTopicState(
      { learnedDate: "2026-12-07", stage: "weekly", nextDueDate: "2026-12-13", weeklyCompletedCount: 0 },
      "2026-12-13",
    );
    assert.equal(w1.nextStage, "weekly");
    assert.equal(w1.nextDueDate, "2026-12-20");
    assert.equal(w1.weeklyCompletedCount, 1);

    const w4 = computeNextTopicState(
      { learnedDate: "2026-12-07", stage: "weekly", nextDueDate: "2027-01-03", weeklyCompletedCount: 3 },
      "2027-01-03",
    );
    assert.equal(w4.nextStage, "solidified");
    assert.equal(w4.nextDueDate, null);
    assert.equal(w4.weeklyCompletedCount, 4);
  });

  it("avoids double-review on the same Sunday when Day +3 lands on a Sunday", () => {
    const step = computeNextTopicState(
      { learnedDate: "2026-12-10", stage: "day3", nextDueDate: "2026-12-13", weeklyCompletedCount: 0 },
      "2026-12-13",
    );
    assert.equal(step.nextStage, "weekly");
    assert.equal(step.nextDueDate, "2026-12-20");
  });

  it("keeps a late Day 0 revision on schedule if still before +3d, else defers 1 day", () => {
    const oneDayLate = computeNextTopicState(
      { learnedDate: "2026-12-07", stage: "day0", nextDueDate: "2026-12-07", weeklyCompletedCount: 0 },
      "2026-12-08",
    );
    assert.equal(oneDayLate.nextDueDate, "2026-12-10");

    const fourDaysLate = computeNextTopicState(
      { learnedDate: "2026-12-07", stage: "day0", nextDueDate: "2026-12-07", weeklyCompletedCount: 0 },
      "2026-12-11",
    );
    assert.equal(fourDaysLate.nextDueDate, "2026-12-12");
  });

  it("schedules late Sunday catch-up for the next Sunday strictly after completion", () => {
    const wednesdayCatchup = computeNextTopicState(
      { learnedDate: "2026-12-01", stage: "weekly", nextDueDate: "2026-12-06", weeklyCompletedCount: 1 },
      "2026-12-16",
    );
    assert.equal(wednesdayCatchup.nextStage, "weekly");
    assert.equal(wednesdayCatchup.weeklyCompletedCount, 2);
    assert.equal(wednesdayCatchup.nextDueDate, "2026-12-20");
  });
});

describe("monthly cycle nearest-Sunday rule", () => {
  it("picks the exact Sunday nearest the last day of each month", () => {
    // Nov 30, 2026 is Monday -> Nov 29 (1 day before)
    assert.equal(getMonthlyCycle(2026, 11).cycleDate, "2026-11-29");
    // Dec 31, 2026 is Thursday -> Jan 3, 2027 (3 days after vs 4 days before)
    assert.equal(getMonthlyCycle(2026, 12).cycleDate, "2027-01-03");
    // Jan 31, 2027 is Sunday -> Jan 31, 2027
    assert.equal(getMonthlyCycle(2027, 1).cycleDate, "2027-01-31");
    // Mar 31, 2027 is Wednesday -> Mar 28, 2027 (3 days before vs 4 days after)
    assert.equal(getMonthlyCycle(2027, 3).cycleDate, "2027-03-28");
    // Apr 30, 2027 is Friday -> May 2, 2027 (2 days after)
    assert.equal(getMonthlyCycle(2027, 4).cycleDate, "2027-05-02");
    // Jul 31, 2027 is Saturday -> Aug 1, 2027 (1 day after)
    assert.equal(getMonthlyCycle(2027, 7).cycleDate, "2027-08-01");
  });

  it("detects spillover monthly cycles inside date ranges", () => {
    const cycles = getMonthlyCyclesInRange("2027-01-01", "2027-01-31");
    assert.deepEqual(
      cycles.map((c) => `${c.cycleKey}:${c.cycleDate}`),
      ["2026-12:2027-01-03", "2027-01:2027-01-31"],
    );
  });

  it("excludes already-released cycles from upcoming list", () => {
    const upcoming = getUpcomingMonthlyCycles("2026-12-10", new Set(["2026-12"]), 2);
    assert.deepEqual(
      upcoming.map((c) => c.cycleKey),
      ["2027-01", "2027-02"],
    );
  });
});

describe("monthly strict least-recently-reviewed FIFO rotation", () => {
  it("prioritizes never-reviewed chapters in completion order, then oldest reviewed, skipping pending ones", () => {
    const chapters = [
      { id: "c-reviewed-recent", lastMonthlyReviewedAt: "2026-11-29T10:00:00Z", completedAt: "2026-09-01T10:00:00Z", createdAt: "2026-09-01T10:00:00Z" },
      { id: "c-reviewed-old", lastMonthlyReviewedAt: "2026-10-25T10:00:00Z", completedAt: "2026-09-10T10:00:00Z", createdAt: "2026-09-10T10:00:00Z" },
      { id: "c-new-2", lastMonthlyReviewedAt: null, completedAt: "2026-12-05T10:00:00Z", createdAt: "2026-12-01T10:00:00Z" },
      { id: "c-new-1", lastMonthlyReviewedAt: null, completedAt: "2026-12-02T10:00:00Z", createdAt: "2026-12-01T10:00:00Z" },
      { id: "c-pending", lastMonthlyReviewedAt: null, completedAt: "2026-11-01T10:00:00Z", createdAt: "2026-11-01T10:00:00Z" },
    ];

    const batch = selectNextMonthlyBatch(chapters, new Set(["c-pending"]), 3);
    assert.deepEqual(
      batch.map((c) => c.id),
      ["c-new-1", "c-new-2", "c-reviewed-old"],
    );
  });

  it("orders never-reviewed chapters by readyAt when a later-completed chapter solidifies earlier", () => {
    const chapters = [
      {
        id: "c-completed-first-solidified-later",
        lastMonthlyReviewedAt: null,
        completedAt: "2026-11-20T10:00:00Z",
        readyAt: "2026-12-27T10:00:00Z",
        createdAt: "2026-11-01T10:00:00Z",
      },
      {
        id: "c-completed-second-solidified-earlier",
        lastMonthlyReviewedAt: null,
        completedAt: "2026-11-25T10:00:00Z",
        readyAt: "2026-12-13T10:00:00Z",
        createdAt: "2026-11-05T10:00:00Z",
      },
    ];

    const batch = selectNextMonthlyBatch(chapters, new Set(), 5);
    assert.deepEqual(
      batch.map((c) => c.id),
      ["c-completed-second-solidified-earlier", "c-completed-first-solidified-later"],
    );
  });
});

describe("chapter monthly eligibility gating", () => {
  const baseChapter = {
    status: "completed" as const,
    completedDate: "2026-12-01",
    completedAt: "2026-12-01T10:00:00Z",
    createdAt: "2026-11-15T10:00:00Z",
  };

  it("blocks completed chapters that still have topics in day0, day3, or weekly stages", () => {
    const eligibility = evaluateChapterMonthlyEligibility(
      baseChapter,
      [
        { stage: "solidified", lastReviewedAt: "2026-12-06T10:00:00Z" },
        { stage: "weekly", lastReviewedAt: "2026-12-06T10:00:00Z" },
        { stage: "day3", lastReviewedAt: "2026-12-02T10:00:00Z" },
        { stage: "day0", lastReviewedAt: null },
      ],
      "UTC",
      "2026-11-01",
    );

    assert.equal(eligibility.eligible, false);
    assert.equal(eligibility.totalTopics, 4);
    assert.equal(eligibility.solidifiedTopics, 1);
    assert.equal(eligibility.remainingTopics, 3);
    assert.equal(eligibility.readyAt, null);
    assert.equal(eligibility.readyDate, null);
    assert.equal(isChapterEligibleForCycle(eligibility, "2027-01-03"), false);
  });

  it("qualifies completed chapters once all topics are solidified using max(completedAt, latest topic review)", () => {
    const eligibility = evaluateChapterMonthlyEligibility(
      baseChapter,
      [
        { stage: "solidified", lastReviewedAt: "2026-12-13T09:00:00Z" },
        { stage: "solidified", lastReviewedAt: "2026-12-27T15:30:00Z" },
      ],
      "UTC",
      "2026-11-01",
    );

    assert.equal(eligibility.eligible, true);
    assert.equal(eligibility.solidifiedTopics, 2);
    assert.equal(eligibility.remainingTopics, 0);
    assert.equal(eligibility.readyAt?.toISOString(), "2026-12-27T15:30:00.000Z");
    assert.equal(eligibility.readyDate, "2026-12-27");
    assert.equal(eligibility.latestTopicSolidifiedDate, "2026-12-27");
  });

  it("uses completedAt/completedDate when all topics solidified before the chapter was marked completed", () => {
    const eligibility = evaluateChapterMonthlyEligibility(
      {
        status: "completed",
        completedDate: "2026-12-20",
        completedAt: "2026-12-20T12:00:00Z",
        createdAt: "2026-11-01T10:00:00Z",
      },
      [{ stage: "solidified", lastReviewedAt: "2026-12-06T09:00:00Z" }],
      "UTC",
      "2026-11-01",
    );

    assert.equal(eligibility.eligible, true);
    assert.equal(eligibility.readyAt?.toISOString(), "2026-12-20T12:00:00.000Z");
    assert.equal(eligibility.readyDate, "2026-12-20");
    assert.equal(isChapterEligibleForCycle(eligibility, "2026-12-20"), true);
  });

  it("keeps in_progress and retired chapters ineligible even when all topics are solidified", () => {
    const topics = [{ stage: "solidified" as const, lastReviewedAt: "2026-12-06T09:00:00Z" }];
    assert.equal(
      evaluateChapterMonthlyEligibility({ ...baseChapter, status: "in_progress" }, topics, "UTC", "2026-11-01")
        .eligible,
      false,
    );
    assert.equal(
      evaluateChapterMonthlyEligibility({ ...baseChapter, status: "retired" }, topics, "UTC", "2026-11-01")
        .eligible,
      false,
    );
  });

  it("allows completed chapters with 0 topics to enter monthly rotation immediately", () => {
    const eligibility = evaluateChapterMonthlyEligibility(baseChapter, [], "UTC", "2026-11-01");
    assert.equal(eligibility.eligible, true);
    assert.equal(eligibility.totalTopics, 0);
    assert.equal(eligibility.readyDate, "2026-12-01");
    assert.equal(eligibility.latestTopicSolidifiedDate, null);
    assert.equal(isChapterEligibleForCycle(eligibility, "2026-12-01"), true);
    assert.equal(isChapterEligibleForCycle(eligibility, "2026-11-29"), false);
  });

  it("excludes chapters whose last topic solidified on or after the Monthly Sunday cycle date", () => {
    const eligibility = evaluateChapterMonthlyEligibility(
      baseChapter,
      [{ stage: "solidified", lastReviewedAt: "2027-01-03T08:00:00Z" }],
      "UTC",
      "2026-11-01",
    );

    assert.equal(isChapterEligibleForCycle(eligibility, "2026-11-29"), false);
    assert.equal(isChapterEligibleForCycle(eligibility, "2027-01-03"), false);
    assert.equal(isChapterEligibleForCycle(eligibility, "2027-01-31"), true);
  });

  it("respects user timezone when deriving latestTopicSolidifiedDate", () => {
    // 2027-01-02T20:00:00Z is 2027-01-03T01:30:00 in Asia/Kolkata (+05:30)
    const eligibility = evaluateChapterMonthlyEligibility(
      baseChapter,
      [{ stage: "solidified", lastReviewedAt: "2027-01-02T20:00:00Z" }],
      "Asia/Kolkata",
      "2026-11-01",
    );

    assert.equal(eligibility.latestTopicSolidifiedDate, "2027-01-03");
    assert.equal(isChapterEligibleForCycle(eligibility, "2027-01-03"), false);
    assert.equal(isChapterEligibleForCycle(eligibility, "2027-01-31"), true);
  });
});
