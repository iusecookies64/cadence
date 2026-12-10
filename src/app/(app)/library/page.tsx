import { requireUser } from "@/lib/auth";
import { getLibraryData } from "@/lib/queries";
import { LibraryView } from "@/components/library-view";

export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const user = await requireUser();
  const data = await getLibraryData(user);

  return <LibraryView data={data} />;
}
