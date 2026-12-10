import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/http";
import { getScheduleData } from "@/lib/queries";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const url = new URL(request.url);
  const yearParam = url.searchParams.get("year");
  const monthParam = url.searchParams.get("month");
  const year = yearParam ? Number.parseInt(yearParam, 10) : undefined;
  const month = monthParam ? Number.parseInt(monthParam, 10) : undefined;

  const data = await getScheduleData(auth.user, year, month);
  return NextResponse.json(data);
}
