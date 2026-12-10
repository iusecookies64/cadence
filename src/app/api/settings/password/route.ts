import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { readJsonBody, requireApiUser, validationErrorResponse } from "@/lib/http";
import { changePasswordSchema } from "@/lib/validation";

export async function PATCH(request: Request) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await readJsonBody(request);
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) return validationErrorResponse(parsed.error);

  if (!verifyPassword(parsed.data.currentPassword, auth.user.passwordHash)) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
  }

  const db = getDb();
  await db
    .update(users)
    .set({ passwordHash: hashPassword(parsed.data.newPassword) })
    .where(eq(users.id, auth.user.id));

  return NextResponse.json({ ok: true });
}
