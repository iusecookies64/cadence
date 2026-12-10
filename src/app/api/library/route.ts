import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/http";
import { getLibraryData } from "@/lib/queries";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;
  const data = await getLibraryData(auth.user);
  return NextResponse.json(data);
}
