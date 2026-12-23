import { AccountPanel } from "@/components/account/AccountPanel";
import { requireCabinet } from "@/lib/queries/cabinet";

export default async function CabinetAccountPage({ searchParams }: PageProps<"/[locale]/cabinet/account">) {
  const { actor } = await requireCabinet();
  return <AccountPanel userId={actor.id} changed={(await searchParams).changed === "1"} />;
}
