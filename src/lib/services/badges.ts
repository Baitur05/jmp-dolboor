/**
 * Выдача значков. Вызывается внутри транзакции проверки/отмены,
 * поэтому значок появляется атомарно вместе с баллами.
 */
import { audit } from "@/lib/audit";
import type { Tx } from "@/lib/db";
import { diffBadges, earnedBadges, type BadgeStats } from "@/lib/domain/badges";
import { REASON } from "@/lib/domain/points";

export async function badgeStats(tx: Tx, teamId: string): Promise<BadgeStats> {
  const [accepted, done, total, speedBonuses] = await Promise.all([
    tx.submission.count({ where: { teamId, status: "ACCEPTED" } }),
    tx.task.findMany({
      where: { submissions: { some: { teamId, status: "ACCEPTED" } } },
      select: { categoryId: true },
      distinct: ["categoryId"],
    }),
    tx.category.count({ where: { tasks: { some: { status: { in: ["PUBLISHED", "FINISHED"] } } } } }),
    tx.pointsEntry.count({ where: { teamId, reason: REASON.speedBonus, reversesId: null, reversedBy: { is: null } } }),
  ]);
  return { accepted, categoriesDone: done.length, categoriesTotal: total, speedBonuses };
}

/** Приводит значки команды к правилам. Возвращает коды выданных и снятых. */
export async function syncBadges(tx: Tx, teamId: string, actorId: string | null) {
  const [stats, held, all] = await Promise.all([
    badgeStats(tx, teamId),
    tx.teamBadge.findMany({ where: { teamId }, select: { badge: { select: { id: true, code: true } } } }),
    tx.badge.findMany(),
  ]);
  const byCode = new Map(all.map((b) => [b.code, b]));
  // Значок, которого нет в справочнике, выдать нельзя — пропускаем
  const earned = earnedBadges(stats).filter((c) => byCode.has(c));
  const { award, revoke } = diffBadges(
    earned,
    held.map((h) => h.badge.code),
  );

  for (const code of award) {
    const b = byCode.get(code)!;
    await tx.teamBadge.create({ data: { teamId, badgeId: b.id } });
    await tx.notification.create({
      data: { teamId, kind: "badge", payload: { code, badgeKy: b.nameKy, badgeRu: b.nameRu } },
    });
    await audit(tx, { userId: actorId, action: "badge.award", entity: "Team", entityId: teamId, after: { badge: code, stats } });
  }
  for (const code of revoke) {
    const b = byCode.get(code)!;
    await tx.teamBadge.delete({ where: { teamId_badgeId: { teamId, badgeId: b.id } } });
    await audit(tx, { userId: actorId, action: "badge.revoke", entity: "Team", entityId: teamId, before: { badge: code }, after: { stats } });
  }
  return { award, revoke };
}
