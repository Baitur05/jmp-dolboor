import type { Db, Tx } from "@/lib/db";

/**
 * Конфликт сериализации Postgres (40001). Prisma сообщает его по-разному:
 * кодом P2034 или, через driver adapter, как TransactionWriteConflict.
 */
export function isWriteConflict(e: unknown): boolean {
  const err = e as { code?: string; message?: string; cause?: { kind?: string; originalCode?: string } };
  return (
    err?.code === "P2034" ||
    err?.cause?.kind === "TransactionWriteConflict" ||
    err?.cause?.originalCode === "40001" ||
    /TransactionWriteConflict|could not serialize access/.test(String(err?.message ?? ""))
  );
}

/** Serializable-транзакция с повтором при конфликте (одновременные запросы). */
export async function serializable<T>(client: Db, fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await client.$transaction(fn, { isolationLevel: "Serializable" });
    } catch (e) {
      if (isWriteConflict(e) && attempt < 6) {
        await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * (attempt + 1)));
        continue;
      }
      throw e;
    }
  }
}
