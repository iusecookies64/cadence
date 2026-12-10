import { NextResponse } from "next/server";
import { and, count, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import {
  chapters,
  reviewLogs,
  subjects,
  topics,
  type TopicPreviousState,
} from "@/db/schema";
import { isValidUuid, requireApiUser } from "@/lib/http";
import { computeNextTopicState, getTodayInTimezone } from "@/lib/schedule";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid topic ID." }, { status: 400 });
  }

  const db = getDb();
  const today = getTodayInTimezone(auth.user.timezone);
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    const rows = await tx
      .select({
        topic: topics,
        chapterName: chapters.name,
        chapterStatus: chapters.status,
        subjectName: subjects.name,
      })
      .from(topics)
      .innerJoin(chapters, eq(topics.chapterId, chapters.id))
      .innerJoin(subjects, eq(chapters.subjectId, subjects.id))
      .where(and(eq(topics.id, id), eq(topics.userId, auth.user.id)))
      .limit(1);

    const match = rows[0];
    if (!match) {
      return { status: 404 as const, error: "Topic not found." };
    }

    const { topic, chapterName, chapterStatus, subjectName } = match;
    if (topic.stage === "solidified") {
      return { status: 409 as const, error: "This topic is already solidified." };
    }

    const previousState: TopicPreviousState = {
      kind: "topic",
      stage: topic.stage,
      nextDueDate: topic.nextDueDate,
      queuedAt: topic.queuedAt.toISOString(),
      day0CompletedAt: topic.day0CompletedAt ? topic.day0CompletedAt.toISOString() : null,
      day3CompletedAt: topic.day3CompletedAt ? topic.day3CompletedAt.toISOString() : null,
      weeklyCompletedCount: topic.weeklyCompletedCount,
      lastReviewedAt: topic.lastReviewedAt ? topic.lastReviewedAt.toISOString() : null,
    };

    const transition = computeNextTopicState(
      {
        learnedDate: topic.learnedDate,
        stage: topic.stage,
        nextDueDate: topic.nextDueDate,
        weeklyCompletedCount: topic.weeklyCompletedCount,
      },
      today,
    );

    const [updated] = await tx
      .update(topics)
      .set({
        stage: transition.nextStage,
        nextDueDate: transition.nextDueDate,
        queuedAt: now,
        day0CompletedAt: transition.completedStage === "day0" ? now : topic.day0CompletedAt,
        day3CompletedAt: transition.completedStage === "day3" ? now : topic.day3CompletedAt,
        weeklyCompletedCount: transition.weeklyCompletedCount,
        lastReviewedAt: now,
      })
      .where(and(eq(topics.id, topic.id), eq(topics.userId, auth.user.id)))
      .returning();

    const [log] = await tx
      .insert(reviewLogs)
      .values({
        userId: auth.user.id,
        itemType: "topic",
        topicId: topic.id,
        chapterId: topic.chapterId,
        stage: transition.completedStage,
        weeklyNumber: transition.weeklyNumber,
        titleSnapshot: topic.title,
        subjectNameSnapshot: subjectName,
        chapterNameSnapshot: chapterName,
        reviewDate: today,
        previousState,
        completedAt: now,
      })
      .returning({ id: reviewLogs.id });

    let summary = transition.summary;
    if (transition.nextStage === "solidified" && chapterStatus === "completed") {
      const [remainingRes] = await tx
        .select({ value: count() })
        .from(topics)
        .where(
          and(
            eq(topics.userId, auth.user.id),
            eq(topics.chapterId, topic.chapterId),
            ne(topics.stage, "solidified"),
          ),
        );
      if (Number(remainingRes?.value ?? 0) === 0) {
        summary = `Solidified — all topics in "${chapterName}" are done; chapter is now ready for monthly rotation.`;
      }
    }

    return {
      status: 200 as const,
      topic: updated,
      reviewLogId: log.id,
      summary,
    };
  });

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    topic: result.topic,
    reviewLogId: result.reviewLogId,
    summary: result.summary,
  });
}
