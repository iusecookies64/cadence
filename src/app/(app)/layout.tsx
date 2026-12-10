import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { getSidebarCounts } from "@/lib/queries";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const counts = await getSidebarCounts(user);

  return (
    <AppShell username={user.username} counts={counts}>
      {children}
    </AppShell>
  );
}
