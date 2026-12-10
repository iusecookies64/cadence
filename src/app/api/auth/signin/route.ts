import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  attachSessionCookie,
  createSession,
  shouldUseSecureCookie,
  toSafeUser,
  verifyPassword,
} from "@/lib/auth";
import { readJsonBody, validationErrorResponse } from "@/lib/http";
import { signInSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  const parsed = signInSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const db = getDb();
  const usernameLower = parsed.data.username.toLowerCase();
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.usernameLower, usernameLower))
    .limit(1);

  const user = rows[0];
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
  }

  const { token, expiresAt } = await createSession(user.id);
  const response = NextResponse.json({ user: toSafeUser(user) });
  attachSessionCookie(response.headers, token, expiresAt, shouldUseSecureCookie(request));
  return response;
}
