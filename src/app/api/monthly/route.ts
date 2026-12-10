import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/http";
import { getMonthlyPageData } from "@/lib/queries";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;
  const data = await getMonthlyPageData(auth.user);
  return NextResponse.json(data);
}
