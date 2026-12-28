import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { getObservatoryData } from "@/lib/queries";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const observatory = await getObservatoryData(user);

  return (
    <AppShell username={user.username} observatory={observatory}>
      {children}
    </AppShell>
  );
}
