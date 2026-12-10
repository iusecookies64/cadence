import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { chapters, topics } from "@/db/schema";
import { isValidUuid, readJsonBody, requireApiUser, validationErrorResponse } from "@/lib/http";
import { getTodayInTimezone } from "@/lib/schedule";
import { updateTopicSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid topic ID." }, { status: 400 });
  }

  const body = await readJsonBody(request);
  const parsed = updateTopicSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const db = getDb();
  if (parsed.data.chapterId) {
    const ownedChapter = await db
      .select({ id: chapters.id })
      .from(chapters)
      .where(and(eq(chapters.id, parsed.data.chapterId), eq(chapters.userId, auth.user.id)))
      .limit(1);
    if (ownedChapter.length === 0) {
      return NextResponse.json({ error: "Target chapter was not found." }, { status: 404 });
    }
  }

  const updates: Partial<typeof topics.$inferInsert> = {};
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes?.trim() || null;
  if (parsed.data.chapterId !== undefined) updates.chapterId = parsed.data.chapterId;

  if (parsed.data.action === "reset") {
    const today = getTodayInTimezone(auth.user.timezone);
    updates.learnedDate = today;
    updates.stage = "day0";
    updates.nextDueDate = today;
    updates.queuedAt = new Date();
    updates.day0CompletedAt = null;
    updates.day3CompletedAt = null;
    updates.weeklyCompletedCount = 0;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No changes submitted." }, { status: 400 });
  }

  const [updated] = await db
    .update(topics)
    .set(updates)
    .where(and(eq(topics.id, id), eq(topics.userId, auth.user.id)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }

  return NextResponse.json({ topic: updated });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid topic ID." }, { status: 400 });
  }

  const db = getDb();
  const [deleted] = await db
    .delete(topics)
    .where(and(eq(topics.id, id), eq(topics.userId, auth.user.id)))
    .returning({ id: topics.id });

  if (!deleted) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
