import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/http";
import { getDashboardData } from "@/lib/queries";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;
  const data = await getDashboardData(auth.user);
  return NextResponse.json(data);
}
