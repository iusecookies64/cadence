import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { chapters, topics } from "@/db/schema";
import { readJsonBody, requireApiUser, validationErrorResponse } from "@/lib/http";
import { getTodayInTimezone } from "@/lib/schedule";
import { createTopicSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const db = getDb();
  const rows = await db
    .select()
    .from(topics)
    .where(eq(topics.userId, auth.user.id))
    .orderBy(desc(topics.learnedDate), desc(topics.createdAt));

  return NextResponse.json({ topics: rows });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await readJsonBody(request);
  const parsed = createTopicSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const db = getDb();
  const ownedChapter = await db
    .select({ id: chapters.id })
    .from(chapters)
    .where(and(eq(chapters.id, parsed.data.chapterId), eq(chapters.userId, auth.user.id)))
    .limit(1);

  if (ownedChapter.length === 0) {
    return NextResponse.json({ error: "Selected chapter was not found." }, { status: 404 });
  }

  const learnedDate = parsed.data.learnedDate ?? getTodayInTimezone(auth.user.timezone);
  const now = new Date();

  const [created] = await db
    .insert(topics)
    .values({
      userId: auth.user.id,
      chapterId: parsed.data.chapterId,
      title: parsed.data.title,
      notes: parsed.data.notes?.trim() || null,
      learnedDate,
      stage: "day0",
      nextDueDate: learnedDate,
      queuedAt: now,
      weeklyCompletedCount: 0,
    })
    .returning();

  return NextResponse.json({ topic: created }, { status: 201 });
}
