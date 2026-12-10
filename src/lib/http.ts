import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { getCurrentUser } from "./auth";
import type { UserRow } from "@/db/schema";

export async function requireApiUser(): Promise<
  { user: UserRow; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  return { user };
}

export function validationErrorResponse(error: ZodError): NextResponse {
  const first = error.issues[0];
  return NextResponse.json(
    {
      error: first?.message || "Invalid request payload.",
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    },
    { status: 400 },
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
