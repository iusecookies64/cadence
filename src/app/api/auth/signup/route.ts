import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  attachSessionCookie,
  createSession,
  hashPassword,
  shouldUseSecureCookie,
  toSafeUser,
} from "@/lib/auth";
import { readJsonBody, validationErrorResponse } from "@/lib/http";
import { getTodayInTimezone, isValidTimezone } from "@/lib/schedule";
import { signUpSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  const parsed = signUpSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const username = parsed.data.username;
  const usernameLower = username.toLowerCase();
  const timezone =
    parsed.data.timezone && isValidTimezone(parsed.data.timezone) ? parsed.data.timezone : "UTC";
  const createdDate = getTodayInTimezone(timezone);

  const db = getDb();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.usernameLower, usernameLower))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json(
      { error: "That username is already taken. Try another one." },
      { status: 409 },
    );
  }

  const passwordHash = hashPassword(parsed.data.password);
  const [created] = await db
    .insert(users)
    .values({
      username,
      usernameLower,
      passwordHash,
      timezone,
      createdDate,
      monthlyBatchSize: 5,
    })
    .onConflictDoNothing({ target: users.usernameLower })
    .returning();

  if (!created) {
    return NextResponse.json(
      { error: "That username is already taken. Try another one." },
      { status: 409 },
    );
  }

  const { token, expiresAt } = await createSession(created.id);
  const response = NextResponse.json({ user: toSafeUser(created) }, { status: 201 });
  attachSessionCookie(response.headers, token, expiresAt, shouldUseSecureCookie(request));
  return response;
}
