import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { toSafeUser } from "@/lib/auth";
import { readJsonBody, requireApiUser, validationErrorResponse } from "@/lib/http";
import { updateSettingsSchema } from "@/lib/validation";

export async function PATCH(request: Request) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await readJsonBody(request);
  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  const updates: Partial<typeof users.$inferInsert> = {};
  if (parsed.data.monthlyBatchSize !== undefined) {
    updates.monthlyBatchSize = parsed.data.monthlyBatchSize;
  }
  if (parsed.data.timezone !== undefined) {
    updates.timezone = parsed.data.timezone;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ user: toSafeUser(auth.user) });
  }

  const db = getDb();
  const [updated] = await db
    .update(users)
    .set(updates)
    .where(eq(users.id, auth.user.id))
    .returning();

  return NextResponse.json({ user: toSafeUser(updated) });
}
