/** Загруженные файлы: дневной лимит команды и уборка того, что так и не отправили. */
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { cleanupUploads, registerUpload, removeUnusedFiles, uploadsAvailable } from "@/lib/services/uploads";
import type { Storage } from "@/lib/storage";

const url = process.env.DATABASE_URL_TEST;
const suite = url ? describe : describe.skip;
const HOUR = 60 * 60 * 1000;

suite("загруженные файлы (БД)", () => {
  let db: PrismaClient;
  let removed: string[];
  const storage = { remove: async (key: string) => void removed.push(key) } as unknown as Storage;
  const now = new Date("2026-12-20T10:00:00Z");

  beforeAll(() => {
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  });
  afterAll(async () => {
    await db?.$disconnect();
  });
  beforeEach(async () => {
    removed = [];
    await db.upload.deleteMany();
  });

  it("лимит за сутки держится и при параллельной загрузке", async () => {
    const results = await Promise.all(Array.from({ length: 6 }, (_, i) => registerUpload(db, "t1", `submissions/p${i}.jpg`, now, 4)));
    expect(results.filter(Boolean)).toHaveLength(4);
    expect(await registerUpload(db, "t2", "submissions/other.jpg", now, 4)).toBe(true);
  });

  it("тот же файл лимит не тратит, через сутки лимит снова свободен", async () => {
    expect(await registerUpload(db, "t1", "submissions/a.jpg", now, 1)).toBe(true);
    expect(await registerUpload(db, "t1", "submissions/a.jpg", now, 1)).toBe(true);
    expect(await registerUpload(db, "t1", "submissions/b.jpg", now, 1)).toBe(false);
    expect(await registerUpload(db, "t1", "submissions/b.jpg", new Date(now.getTime() + 25 * HOUR), 1)).toBe(true);
  });

  it("уборка удаляет только старые неотправленные файлы", async () => {
    await registerUpload(db, "t1", "submissions/old.jpg", new Date(now.getTime() - 25 * HOUR));
    await registerUpload(db, "t1", "submissions/new.jpg", now);
    expect(await cleanupUploads(db, storage, now)).toBe(1);
    expect(removed).toEqual(["submissions/old.jpg"]);
    expect(await uploadsAvailable(db, ["submissions/new.jpg"])).toBe(true);
    expect(await uploadsAvailable(db, ["submissions/new.jpg", "submissions/old.jpg"])).toBe(false);
  });

  it("файлы вне папок загрузок не удаляются", async () => {
    expect(await removeUnusedFiles(db, storage, ["demo/photo.svg", "../secret", "submissions/free.jpg"])).toBe(1);
    expect(removed).toEqual(["submissions/free.jpg"]);
  });
});
