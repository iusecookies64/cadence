import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { chapters, monthlyQueueItems, reviewLogs, topics } from "@/db/schema";
import { isValidUuid, requireApiUser } from "@/lib/http";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid review log ID." }, { status: 400 });
  }

  const db = getDb();
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(reviewLogs)
      .where(
        and(
          eq(reviewLogs.id, id),
          eq(reviewLogs.userId, auth.user.id),
          isNull(reviewLogs.undoneAt),
        ),
      )
      .limit(1);

    const log = rows[0];
    if (!log || !log.previousState) {
      return { status: 404 as const, error: "Review cannot be undone." };
    }

    if (log.previousState.kind === "topic") {
      if (!log.topicId) {
        return { status: 409 as const, error: "Topic no longer exists." };
      }
      const prev = log.previousState;
      const [restored] = await tx
        .update(topics)
        .set({
          stage: prev.stage,
          nextDueDate: prev.nextDueDate,
          queuedAt: new Date(prev.queuedAt),
          day0CompletedAt: prev.day0CompletedAt ? new Date(prev.day0CompletedAt) : null,
          day3CompletedAt: prev.day3CompletedAt ? new Date(prev.day3CompletedAt) : null,
          weeklyCompletedCount: prev.weeklyCompletedCount,
          lastReviewedAt: prev.lastReviewedAt ? new Date(prev.lastReviewedAt) : null,
        })
        .where(and(eq(topics.id, log.topicId), eq(topics.userId, auth.user.id)))
        .returning({ id: topics.id });

      if (!restored) {
        return { status: 409 as const, error: "Topic no longer exists." };
      }
    } else if (log.previousState.kind === "chapter") {
      if (!log.chapterId) {
        return { status: 409 as const, error: "Chapter no longer exists." };
      }
      const prev = log.previousState;
      const [restoredItem] = await tx
        .update(monthlyQueueItems)
        .set({ status: "pending", completedAt: null })
        .where(
          and(
            eq(monthlyQueueItems.id, prev.monthlyQueueItemId),
            eq(monthlyQueueItems.userId, auth.user.id),
          ),
        )
        .returning({ id: monthlyQueueItems.id });

      if (!restoredItem) {
        return { status: 409 as const, error: "Monthly queue entry no longer exists." };
      }

      await tx
        .update(chapters)
        .set({
          lastMonthlyReviewedAt: prev.lastMonthlyReviewedAt
            ? new Date(prev.lastMonthlyReviewedAt)
            : null,
          monthlyReviewCount: prev.monthlyReviewCount,
        })
        .where(and(eq(chapters.id, log.chapterId), eq(chapters.userId, auth.user.id)));
    }

    await tx
      .update(reviewLogs)
      .set({ undoneAt: now })
      .where(and(eq(reviewLogs.id, log.id), eq(reviewLogs.userId, auth.user.id)));

    return { status: 200 as const, summary: `Restored "${log.titleSnapshot}" to its queue.` };
  });

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true, summary: result.summary });
}
