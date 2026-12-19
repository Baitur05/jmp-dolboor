/**
 * Первый администратор на рабочей базе (сид в продакшене запрещён).
 *
 *   DATABASE_URL="…" npx tsx scripts/create-admin.ts --login admin --name "Имя Фамилия"
 *
 * Пароль генерируется и выводится один раз в терминал — сохраните его и смените после входа
 * (Управление → Пользователи → новый пароль). Если логин уже есть — ничего не меняет.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { generatePassword, hashPassword } from "../src/lib/password";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const login = arg("login")?.trim().toLowerCase();
  const name = arg("name")?.trim();
  if (!login || !/^[a-z0-9._-]{3,32}$/.test(login) || !name) {
    console.error('Использование: npx tsx scripts/create-admin.ts --login admin --name "Имя Фамилия"');
    process.exit(1);
  }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    if (await db.user.findUnique({ where: { login } })) {
      console.error(`Пользователь «${login}» уже есть — ничего не изменено.`);
      process.exit(1);
    }
    const password = generatePassword(14);
    const user = await db.user.create({ data: { login, name, role: "ADMIN", passwordHash: await hashPassword(password) } });
    await db.auditLog.create({ data: { userId: null, action: "user.create", entity: "User", entityId: user.id, after: { login, role: "ADMIN", via: "cli" } } });
    console.log(`Администратор создан: ${login}\nПароль (показывается один раз): ${password}`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
