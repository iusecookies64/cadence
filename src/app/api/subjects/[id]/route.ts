import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { subjects } from "@/db/schema";
import { isValidUuid, readJsonBody, requireApiUser, validationErrorResponse } from "@/lib/http";
import { updateSubjectSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid subject ID." }, { status: 400 });
  }

  const body = await readJsonBody(request);
  const parsed = updateSubjectSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const db = getDb();
  if (parsed.data.name) {
    const existing = await db
      .select({ id: subjects.id, name: subjects.name })
      .from(subjects)
      .where(eq(subjects.userId, auth.user.id));
    if (
      existing.some(
        (s) => s.id !== id && s.name.toLowerCase() === parsed.data.name!.toLowerCase(),
      )
    ) {
      return NextResponse.json(
        { error: "Another subject already uses that name." },
        { status: 409 },
      );
    }
  }

  const updates: Partial<typeof subjects.$inferInsert> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.color !== undefined) updates.color = parsed.data.color;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No changes submitted." }, { status: 400 });
  }

  const [updated] = await db
    .update(subjects)
    .set(updates)
    .where(and(eq(subjects.id, id), eq(subjects.userId, auth.user.id)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  return NextResponse.json({ subject: updated });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid subject ID." }, { status: 400 });
  }

  const db = getDb();
  const [deleted] = await db
    .delete(subjects)
    .where(and(eq(subjects.id, id), eq(subjects.userId, auth.user.id)))
    .returning({ id: subjects.id });

  if (!deleted) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
