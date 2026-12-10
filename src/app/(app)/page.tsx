import { requireUser } from "@/lib/auth";
import { getDashboardData } from "@/lib/queries";
import { QueuesDashboard } from "@/components/queues-dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireUser();
  const data = await getDashboardData(user);

  return <QueuesDashboard data={data} />;
}
