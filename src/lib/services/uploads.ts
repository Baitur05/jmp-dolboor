import type { Db } from "@/lib/db";
import type { Storage } from "@/lib/storage";

/** Сколько разных файлов команда может загрузить за сутки. Хватает на 12 полных отчётов. */
export const UPLOADS_PER_DAY = 120;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Записывает загрузку до сохранения файла. false — дневной лимит исчерпан.
 * Повторная загрузка того же файла лимит не тратит, но продлевает срок хранения.
 */
export async function registerUpload(client: Db, teamId: string, key: string, now = new Date(), max = UPLOADS_PER_DAY) {
  return client.$transaction(async (tx) => {
    // Очередь по команде: параллельные загрузки видят друг друга и лимит не обходят
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`upload:${teamId}`}, 0))`;
    const used = await tx.upload.count({
      where: { teamId, key: { not: key }, createdAt: { gte: new Date(now.getTime() - DAY_MS) } },
    });
    if (used >= max) return false;
    await tx.upload.upsert({ where: { key }, create: { key, teamId, createdAt: now }, update: { createdAt: now } });
    return true;
  });
}

/** Файлы из формы ещё лежат в хранилище? Неотправленные фото удаляются через сутки. */
export async function uploadsAvailable(client: Db, keys: string[]) {
  if (keys.length === 0) return true;
  const [fresh, attached] = await Promise.all([
    client.upload.findMany({ where: { key: { in: keys } }, select: { key: true } }),
    client.submissionFile.findMany({ where: { storageKey: { in: keys } }, select: { storageKey: true } }),
  ]);
  const known = new Set([...fresh.map((f) => f.key), ...attached.map((f) => f.storageKey)]);
  return keys.every((k) => known.has(k));
}

/** Удаляет из хранилища файлы, которых нет ни в отчётах, ни в логотипах, ни в открытых формах. */
export async function removeUnusedFiles(client: Db, storage: Storage, keys: string[]) {
  let removed = 0;
  for (const key of new Set(keys)) {
    if (!/^(submissions|logos)\//.test(key)) continue; // демо-фото лежат в самом проекте
    const [inReport, inLogo, inForm] = await Promise.all([
      client.submissionFile.count({ where: { storageKey: key } }),
      key.startsWith("logos/") ? client.team.count({ where: { logoUrl: { endsWith: key } } }) : 0,
      client.upload.count({ where: { key } }),
    ]);
    if (inReport || inLogo || inForm) continue;
    await storage.remove(key);
    removed++;
  }
  return removed;
}

/** Уборка: фото, которые загрузили, но за сутки так и не отправили. */
export async function cleanupUploads(client: Db, storage: Storage, now = new Date(), take = 50) {
  const before = new Date(now.getTime() - DAY_MS);
  const old = await client.upload.findMany({ where: { createdAt: { lt: before } }, orderBy: { createdAt: "asc" }, take });
  let removed = 0;
  for (const u of old) {
    // Запись убирает только один процесс; если файл тем временем загрузили снова — не трогаем
    const { count } = await client.upload.deleteMany({ where: { key: u.key, createdAt: { lt: before } } });
    if (count) removed += await removeUnusedFiles(client, storage, [u.key]);
  }
  return removed;
}
