import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Tx } from "./db";

export type AuditInput = {
  userId: string | null;
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
};

const toJson = (v: unknown) => (v === undefined ? undefined : (JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue));

/** Пишется в той же транзакции, что и само изменение. */
export async function audit(tx: Tx, a: AuditInput) {
  await tx.auditLog.create({
    data: {
      userId: a.userId,
      action: a.action,
      entity: a.entity,
      entityId: a.entityId,
      before: toJson(a.before),
      after: toJson(a.after),
    },
  });
}
