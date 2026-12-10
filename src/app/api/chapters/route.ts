import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { chapters, subjects } from "@/db/schema";
import { readJsonBody, requireApiUser, validationErrorResponse } from "@/lib/http";
import { createChapterSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const db = getDb();
  const rows = await db
    .select()
    .from(chapters)
    .where(eq(chapters.userId, auth.user.id))
    .orderBy(asc(chapters.name));

  return NextResponse.json({ chapters: rows });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await readJsonBody(request);
  const parsed = createChapterSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const db = getDb();
  const ownedSubject = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(and(eq(subjects.id, parsed.data.subjectId), eq(subjects.userId, auth.user.id)))
    .limit(1);

  if (ownedSubject.length === 0) {
    return NextResponse.json({ error: "Selected subject was not found." }, { status: 404 });
  }

  const existing = await db
    .select({ id: chapters.id, name: chapters.name })
    .from(chapters)
    .where(
      and(eq(chapters.userId, auth.user.id), eq(chapters.subjectId, parsed.data.subjectId)),
    );

  if (existing.some((c) => c.name.toLowerCase() === parsed.data.name.toLowerCase())) {
    return NextResponse.json(
      { error: "That chapter already exists in this subject." },
      { status: 409 },
    );
  }

  const [created] = await db
    .insert(chapters)
    .values({
      userId: auth.user.id,
      subjectId: parsed.data.subjectId,
      name: parsed.data.name,
      notes: parsed.data.notes?.trim() || null,
      status: "in_progress",
    })
    .returning();

  return NextResponse.json({ chapter: created }, { status: 201 });
}
