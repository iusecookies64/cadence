import { requireUser, toSafeUser } from "@/lib/auth";
import { SettingsView } from "@/components/settings-view";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  return <SettingsView user={toSafeUser(user)} />;
}
