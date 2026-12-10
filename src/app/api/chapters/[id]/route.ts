import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { chapters, monthlyQueueItems } from "@/db/schema";
import { isValidUuid, readJsonBody, requireApiUser, validationErrorResponse } from "@/lib/http";
import { getTodayInTimezone } from "@/lib/schedule";
import { updateChapterSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid chapter ID." }, { status: 400 });
  }

  const body = await readJsonBody(request);
  const parsed = updateChapterSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const db = getDb();
  const [existing] = await db
    .select()
    .from(chapters)
    .where(and(eq(chapters.id, id), eq(chapters.userId, auth.user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Chapter not found." }, { status: 404 });
  }

  if (parsed.data.name !== undefined) {
    const siblings = await db
      .select({ id: chapters.id, name: chapters.name })
      .from(chapters)
      .where(and(eq(chapters.userId, auth.user.id), eq(chapters.subjectId, existing.subjectId)));
    if (
      siblings.some(
        (c) => c.id !== id && c.name.toLowerCase() === parsed.data.name!.toLowerCase(),
      )
    ) {
      return NextResponse.json(
        { error: "Another chapter in this subject already uses that name." },
        { status: 409 },
      );
    }
  }

  const today = getTodayInTimezone(auth.user.timezone);
  const now = new Date();
  const updates: Partial<typeof chapters.$inferInsert> = {};

  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes?.trim() || null;

  const nextStatus = parsed.data.status;
  if (nextStatus !== undefined && nextStatus !== existing.status) {
    updates.status = nextStatus;
    if (nextStatus === "completed") {
      if (existing.status === "in_progress" || !existing.completedDate) {
        updates.completedDate = today;
        updates.completedAt = now;
      }
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ chapter: existing });
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(chapters)
      .set(updates)
      .where(and(eq(chapters.id, id), eq(chapters.userId, auth.user.id)))
      .returning();

    if (nextStatus === "in_progress" || nextStatus === "retired") {
      await tx
        .delete(monthlyQueueItems)
        .where(
          and(
            eq(monthlyQueueItems.userId, auth.user.id),
            eq(monthlyQueueItems.chapterId, id),
            eq(monthlyQueueItems.status, "pending"),
          ),
        );
    }

    return row;
  });

  return NextResponse.json({ chapter: updated });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid chapter ID." }, { status: 400 });
  }

  const db = getDb();
  const [deleted] = await db
    .delete(chapters)
    .where(and(eq(chapters.id, id), eq(chapters.userId, auth.user.id)))
    .returning({ id: chapters.id });

  if (!deleted) {
    return NextResponse.json({ error: "Chapter not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
