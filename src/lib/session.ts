import "server-only";
import { cache } from "react";
import { auth } from "./auth";
import { db } from "./db";
import type { Actor, Role } from "./permissions";

export class AuthError extends Error {
  constructor(public code: "UNAUTHENTICATED" | "FORBIDDEN") {
    super(code);
  }
}

/**
 * Текущий пользователь, загруженный из БД (а не только из JWT):
 * смена роли или блокировка применяются сразу, без перелогина.
 * Сброс и смена пароля увеличивают sessionVersion — прежние сессии перестают действовать.
 */
export const getActor = cache(async (): Promise<Actor | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  const user = await db.user.findUnique({
    where: { id },
    include: { juryCategories: { select: { id: true } }, juryDistricts: { select: { id: true } } },
  });
  if (!user || !user.isActive || user.sessionVersion !== session.user.sessionVersion) return null;
  return {
    id: user.id,
    role: user.role as Role,
    teamId: user.teamId,
    schoolId: user.schoolId,
    juryCategoryIds: user.juryCategories.map((c) => c.id),
    juryDistrictIds: user.juryDistricts.map((d) => d.id),
  };
});

/** Для server actions и route handlers: бросает AuthError, если роль не подходит. */
export async function requireRole(...roles: Role[]): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw new AuthError("UNAUTHENTICATED");
  if (roles.length && !roles.includes(actor.role)) throw new AuthError("FORBIDDEN");
  return actor;
}

/** Жюри или администратор. */
export function requireStaff(): Promise<Actor> {
  return requireRole("JURY", "ADMIN");
}

/** Только администратор. */
export function requireAdmin(): Promise<Actor> {
  return requireRole("ADMIN");
}
