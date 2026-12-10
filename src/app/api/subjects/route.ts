import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { subjects } from "@/db/schema";
import { readJsonBody, requireApiUser, validationErrorResponse } from "@/lib/http";
import { createSubjectSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const db = getDb();
  const rows = await db
    .select()
    .from(subjects)
    .where(eq(subjects.userId, auth.user.id))
    .orderBy(asc(subjects.name));

  return NextResponse.json({ subjects: rows });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await readJsonBody(request);
  const parsed = createSubjectSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const db = getDb();
  const existing = await db
    .select({ id: subjects.id, name: subjects.name })
    .from(subjects)
    .where(eq(subjects.userId, auth.user.id));

  if (existing.some((s) => s.name.toLowerCase() === parsed.data.name.toLowerCase())) {
    return NextResponse.json(
      { error: "A subject with that name already exists." },
      { status: 409 },
    );
  }

  const [created] = await db
    .insert(subjects)
    .values({
      userId: auth.user.id,
      name: parsed.data.name,
      color: parsed.data.color,
    })
    .returning();

  return NextResponse.json({ subject: created }, { status: 201 });
}
