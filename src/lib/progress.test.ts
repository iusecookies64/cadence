import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculateProgress } from "./progress.ts";
import type { ReviewStage } from "../db/schema";

const log = (reviewDate: string, stage: ReviewStage = "day0", weeklyNumber: number | null = null) => ({
  reviewDate,
  stage,
  weeklyNumber,
  due: reviewDate,
  queued: reviewDate,
});

describe("progress from active review history", () => {
  it("awards the fourth Sunday bonus on top of the pass and includes monthly chapters", () => {
    const date = "2026-12-13";
    const result = calculateProgress(
      date,
      [log(date), log(date, "day3"), log(date, "weekly", 4), log(date, "monthly")],
      [],
      1,
      10,
    );
    assert.equal(result.lumen, 31);
    assert.equal(result.rank.name, "Observer");
    assert.equal(result.streak, 2);
    assert.deepEqual(
      result.achievements.map((a) => a.earned),
      [true, true, false, false, true],
    );
    const undone = calculateProgress(date, [], [], 1, 0);
    assert.equal(undone.lumen, 0);
    assert.equal(undone.streak, 0);
  });

  it("keeps yesterday until today clears and excludes overdue spans but not backdated entries", () => {
    const today = "2026-12-14";
    const yesterday = "2026-12-13";
    const logs = [log("2026-12-12"), log(yesterday), log(today)];
    const pending = { stage: "day3" as const, due: yesterday, queued: today };
    const result = calculateProgress(today, logs, [pending], 2, 0);
    assert.equal(result.beats.length, 35);
    assert.equal(result.streak, 3);
    assert.equal(calculateProgress(today, logs, [], 2, 0).streak, 4);
    const late = { ...log(today, "day3"), due: yesterday, queued: yesterday };
    assert.equal(calculateProgress(today, [...logs, late], [], 2, 0).streak, 1);
    assert.equal(calculateProgress(today, logs, [{ ...pending, queued: yesterday }], 2, 0).streak, 0);
  });

  it("requires four cleared weekly Sundays and preserves a past daily record", () => {
    const dates = ["2026-11-22", "2026-11-29", "2026-12-06", "2026-12-13"];
    const logs = dates.map((date) => log(date, "weekly", 1));
    const pending = { stage: "weekly" as const, due: dates[2], queued: dates[1] };
    assert.equal(calculateProgress(dates[3], logs, [pending], 3, 0).achievements[2].earned, false);
    const result = calculateProgress(
      "2026-12-15",
      [...logs, ...Array(24).fill(log(dates[2]))],
      [],
      3,
      0,
    );
    assert.equal(result.streak, 0);
    assert.equal(result.achievements[2].earned, true);
    assert.equal(result.achievements[3].earned, true);
  });
});
