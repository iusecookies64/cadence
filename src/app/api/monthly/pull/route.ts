import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/http";
import { pullNextMonthlyBatchEarly } from "@/lib/queries";

export async function POST() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const result = await pullNextMonthlyBatchEarly(auth.user);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    cycle: result.cycle,
    addedCount: result.addedCount,
    summary: `Pulled ${result.addedCount} chapter${result.addedCount === 1 ? "" : "s"} for ${result.cycle.label}.`,
  });
}
