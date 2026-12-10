import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  chapters,
  monthlyQueueItems,
  reviewLogs,
  subjects,
  type ChapterPreviousState,
} from "@/db/schema";
import { isValidUuid, requireApiUser } from "@/lib/http";
import { getTodayInTimezone } from "@/lib/schedule";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid queue item ID." }, { status: 400 });
  }

  const db = getDb();
  const today = getTodayInTimezone(auth.user.timezone);
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    const rows = await tx
      .select({
        item: monthlyQueueItems,
        chapter: chapters,
        subjectName: subjects.name,
      })
      .from(monthlyQueueItems)
      .innerJoin(chapters, eq(monthlyQueueItems.chapterId, chapters.id))
      .innerJoin(subjects, eq(chapters.subjectId, subjects.id))
      .where(and(eq(monthlyQueueItems.id, id), eq(monthlyQueueItems.userId, auth.user.id)))
      .limit(1);

    const match = rows[0];
    if (!match) {
      return { status: 404 as const, error: "Monthly queue item not found." };
    }

    if (match.item.status === "completed") {
      return { status: 409 as const, error: "This chapter has already been marked revised." };
    }

    const previousState: ChapterPreviousState = {
      kind: "chapter",
      monthlyQueueItemId: match.item.id,
      lastMonthlyReviewedAt: match.chapter.lastMonthlyReviewedAt
        ? match.chapter.lastMonthlyReviewedAt.toISOString()
        : null,
      monthlyReviewCount: match.chapter.monthlyReviewCount,
    };

    await tx
      .update(monthlyQueueItems)
      .set({ status: "completed", completedAt: now })
      .where(and(eq(monthlyQueueItems.id, match.item.id), eq(monthlyQueueItems.userId, auth.user.id)));

    await tx
      .update(chapters)
      .set({
        lastMonthlyReviewedAt: now,
        monthlyReviewCount: match.chapter.monthlyReviewCount + 1,
      })
      .where(and(eq(chapters.id, match.chapter.id), eq(chapters.userId, auth.user.id)));

    const [log] = await tx
      .insert(reviewLogs)
      .values({
        userId: auth.user.id,
        itemType: "chapter",
        chapterId: match.chapter.id,
        monthlyQueueItemId: match.item.id,
        stage: "monthly",
        titleSnapshot: match.chapter.name,
        subjectNameSnapshot: match.subjectName,
        chapterNameSnapshot: match.chapter.name,
        reviewDate: today,
        previousState,
        completedAt: now,
      })
      .returning({ id: reviewLogs.id });

    return {
      status: 200 as const,
      reviewLogId: log.id,
      summary: `"${match.chapter.name}" rotated to the back of the monthly queue.`,
    };
  });

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    reviewLogId: result.reviewLogId,
    summary: result.summary,
  });
}
