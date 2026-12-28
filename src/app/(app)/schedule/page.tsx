import { requireUser } from "@/lib/auth";
import { getScheduleData } from "@/lib/queries";
import { ScheduleView } from "@/components/schedule-view";

export const dynamic = "force-dynamic";

interface SchedulePageProps {
  searchParams: Promise<{ year?: string; month?: string }>;
}

export default async function SchedulePage({ searchParams }: SchedulePageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const year = params.year ? Number.parseInt(params.year, 10) : undefined;
  const month = params.month ? Number.parseInt(params.month, 10) : undefined;

  const data = await getScheduleData(user, year, month);
  return <ScheduleView key={data.gridStart} data={data} />;
}
