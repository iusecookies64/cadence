import { requireUser } from "@/lib/auth";
import { getMonthlyPageData } from "@/lib/queries";
import { MonthlyView } from "@/components/monthly-view";

export const dynamic = "force-dynamic";

export default async function MonthlyPage() {
  const user = await requireUser();
  const data = await getMonthlyPageData(user);

  return <MonthlyView data={data} />;
}
