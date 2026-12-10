import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  deleteCurrentSession,
  shouldUseSecureCookie,
} from "@/lib/auth";

export async function POST(request: Request) {
  await deleteCurrentSession();
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response.headers, shouldUseSecureCookie(request));
  return response;
}
