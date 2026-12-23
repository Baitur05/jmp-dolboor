/**
 * Чистые функции прав доступа. Без обращений к БД — их легко тестировать,
 * а серверные обработчики вызывают их после загрузки актуальных данных.
 */
export type Role = "MEMBER" | "CAPTAIN" | "JURY" | "ADMIN";

export type Actor = {
  id: string;
  role: Role;
  teamId: string | null;
  schoolId: string | null;
  juryCategoryIds: string[];
  juryDistrictIds: string[];
};

export type TeamRef = {
  id: string;
  schoolId: string;
  districtId: string;
  captainId: string | null;
  membersCanSubmit: boolean;
  status: "ACTIVE" | "BLOCKED";
};

export type SubmissionRef = {
  teamId: string;
  status: "PENDING" | "ACCEPTED" | "NEEDS_REVISION" | "REJECTED" | "WITHDRAWN";
  /** Отклонил отчёт до удовлетворённой апелляции — повторно не проверяет. */
  excludedReviewerId?: string | null;
  task: { categoryId: string };
  team: { schoolId: string; districtId: string };
};

export const STAFF_ROLES: readonly Role[] = ["JURY", "ADMIN"];
export const TEAM_ROLES: readonly Role[] = ["MEMBER", "CAPTAIN"];

/** Префиксы маршрутов → роли, которым они доступны. Используется в proxy и в тестах. */
export const ROUTE_RULES: { prefix: string; roles: readonly Role[] }[] = [
  { prefix: "/admin", roles: STAFF_ROLES },
  { prefix: "/cabinet", roles: TEAM_ROLES },
];

export function rolesForPath(pathname: string): readonly Role[] | null {
  for (const rule of ROUTE_RULES) {
    if (pathname === rule.prefix || pathname.startsWith(rule.prefix + "/")) return rule.roles;
  }
  return null;
}

export function canAccessPath(role: Role | null | undefined, pathname: string): boolean {
  const roles = rolesForPath(pathname);
  if (!roles) return true;
  return !!role && roles.includes(role);
}

export const isAdmin = (a: Pick<Actor, "role"> | null | undefined) => a?.role === "ADMIN";
export const isStaff = (a: Pick<Actor, "role"> | null | undefined) =>
  !!a && STAFF_ROLES.includes(a.role);

/** Видит кабинет команды (свою команду). */
export function canViewTeamCabinet(actor: Actor | null, teamId: string): boolean {
  if (!actor) return false;
  if (actor.role === "ADMIN") return true;
  return TEAM_ROLES.includes(actor.role) && actor.teamId === teamId;
}

/** Капитан своей команды (или admin) управляет составом и профилем. */
export function canManageTeam(actor: Actor | null, team: Pick<TeamRef, "id" | "captainId">): boolean {
  if (!actor) return false;
  if (actor.role === "ADMIN") return true;
  return actor.role === "CAPTAIN" && actor.teamId === team.id && team.captainId === actor.id;
}

/** Отправка отчёта: капитан всегда, участник — если капитан разрешил. Заблокированная команда — нет. */
export function canSubmitReport(actor: Actor | null, team: TeamRef): boolean {
  if (!actor || actor.teamId !== team.id) return false;
  if (team.status !== "ACTIVE") return false;
  if (actor.role === "CAPTAIN") return team.captainId === actor.id;
  if (actor.role === "MEMBER") return team.membersCanSubmit;
  return false;
}

/** Отзыв / редактирование отчёта в статусе PENDING — только капитан. */
export function canWithdrawReport(actor: Actor | null, team: TeamRef, sub: Pick<SubmissionRef, "status" | "teamId">): boolean {
  if (!actor || sub.teamId !== team.id) return false;
  if (sub.status !== "PENDING") return false;
  return actor.role === "CAPTAIN" && actor.teamId === team.id && team.captainId === actor.id;
}

/** Дополнение отчёта после NEEDS_REVISION — тем, кто может отправлять. */
export function canReviseReport(actor: Actor | null, team: TeamRef, sub: Pick<SubmissionRef, "status" | "teamId">): boolean {
  return sub.status === "NEEDS_REVISION" && sub.teamId === team.id && canSubmitReport(actor, team);
}

/** Апелляция на REJECTED — капитан, один раз. */
export function canAppeal(actor: Actor | null, team: TeamRef, sub: Pick<SubmissionRef, "status" | "teamId"> & { appealUsed: boolean }): boolean {
  if (!actor || sub.status !== "REJECTED" || sub.appealUsed) return false;
  return actor.role === "CAPTAIN" && actor.teamId === team.id && sub.teamId === team.id && team.captainId === actor.id;
}

/**
 * Проверка отчёта.
 * - admin — любой отчёт;
 * - jury — только по назначенным категориям/районам (пустой список = все),
 *   никогда команды своей школы (конфликт интересов)
 *   и не тот, чьё решение отменила апелляция.
 */
export function canReviewSubmission(actor: Actor | null, sub: SubmissionRef): boolean {
  if (!actor) return false;
  if (actor.role === "ADMIN") return true;
  if (actor.role !== "JURY") return false;
  if (sub.excludedReviewerId === actor.id) return false;
  if (actor.schoolId && actor.schoolId === sub.team.schoolId) return false;
  const catOk = actor.juryCategoryIds.length === 0 || actor.juryCategoryIds.includes(sub.task.categoryId);
  const distOk = actor.juryDistrictIds.length === 0 || actor.juryDistrictIds.includes(sub.team.districtId);
  return catOk && distOk;
}

/** Разрешено ли admin-действие (CRUD, ручные баллы, сезоны и т.д.). */
export function canAdminister(actor: Actor | null): boolean {
  return isAdmin(actor);
}

/**
 * Решение по апелляции: администратор или член жюри, который
 * может проверять этот отчёт и не принимал первоначальное решение.
 */
export function canDecideAppeal(actor: Actor | null, sub: SubmissionRef & { reviewerId: string | null }): boolean {
  if (!actor) return false;
  if (actor.role === "ADMIN") return true;
  if (sub.reviewerId === actor.id) return false;
  return canReviewSubmission(actor, sub);
}
