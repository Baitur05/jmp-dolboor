"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { cleanText } from "@/lib/sanitize";

export type ContactState = { ok?: boolean; error?: "invalid" | "rate_limited" } | undefined;

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  contact: z.string().trim().min(5).max(120),
  message: z.string().trim().min(10).max(2000),
  website: z.string().max(0).optional(), // ловушка для ботов
});

/** Публичная форма обратной связи: zod + ограничение 3 сообщения / 15 мин с одного IP. */
export async function sendContactMessage(_: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `contact|${ip}`;
  const since = new Date(Date.now() - 15 * 60 * 1000);
  const recent = await db.loginAttempt.count({ where: { key, createdAt: { gte: since } } });
  if (recent >= 3) return { error: "rate_limited" };
  await db.$transaction([
    db.loginAttempt.create({ data: { key, success: true } }),
    db.contactMessage.create({
      data: { name: cleanText(parsed.data.name), contact: cleanText(parsed.data.contact), message: cleanText(parsed.data.message) },
    }),
  ]);
  return { ok: true };
}
