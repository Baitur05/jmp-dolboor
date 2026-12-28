import { AccountPanel } from "@/components/account/AccountPanel";
import { requireStaffPage } from "@/lib/queries/admin";

export default async function AdminAccountPage({ searchParams }: PageProps<"/[locale]/admin/account">) {
  const actor = await requireStaffPage();
  return <AccountPanel userId={actor.id} changed={(await searchParams).changed === "1"} />;
}
