import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { canManageTeam } from "@/lib/permissions";
import { requireCabinet } from "@/lib/queries/cabinet";
import { TeamManager } from "./TeamManager";

export default async function TeamPage() {
  const ctx = await requireCabinet();
  const [t, pub] = await Promise.all([getTranslations("cabinet.team"), getTranslations("team")]);
  const members = await db.user.findMany({
    where: { teamId: ctx.team.id, isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, login: true, grade: true },
  });
  const list = members.map((m) => ({ ...m, isCaptain: m.id === ctx.team.captainId }));

  if (!canManageTeam(ctx.actor, ctx.team)) {
    return (
      <div>
        <h1 className="display text-4xl sm:text-5xl">{t("members")}</h1>
        <p className="mt-2 text-muted">{t("readonly")}</p>
        <ul className="panel mt-6 divide-y divide-ink/5 overflow-hidden">
          {list.map((m) => (
            <li key={m.id} className="px-5 py-4 font-semibold sm:px-6">
              {m.name}
              {m.isCaptain && <span className="ml-2 text-sm font-semibold text-forest">({pub("captain")})</span>}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div>
      <h1 className="sr-only">{t("title")}</h1>
      <TeamManager teamId={ctx.team.id} motto={ctx.team.motto ?? ""} membersCanSubmit={ctx.team.membersCanSubmit} members={list} />
    </div>
  );
}
