"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { CATEGORY_ICONS } from "@/lib/domain/categories";
import { bishkekDate, fields, FormError, id, int, ok, optId, text, toFormError, type FormState } from "@/lib/admin/form";
import { audit } from "@/lib/audit";
import { readableWithWhite } from "@/lib/domain/color";
import { db } from "@/lib/db";
import { TAGS } from "@/lib/queries/rating";
import { cleanText } from "@/lib/sanitize";
import { localizedRedirect } from "@/lib/nav-server";
import { requireAdmin } from "@/lib/session";

function refresh(...tags: (keyof typeof TAGS)[]) {
  for (const tag of tags) updateTag(TAGS[tag]);
  revalidatePath("/[locale]/admin", "layout");
}

const clean = (s: string) => cleanText(s);
const cleanMultiline = (s: string) => cleanText(s);

/* ---------- Задания ---------- */

const taskSchema = z
  .object({
    id: optId,
    titleKy: text(3, 160).transform(clean),
    titleRu: text(3, 160).transform(clean),
    descriptionKy: text(10, 4000).transform(cleanMultiline),
    descriptionRu: text(10, 4000).transform(cleanMultiline),
    categoryId: id,
    levelId: id,
    points: int(1, 1000).optional(),
    kind: z.enum(["DEADLINE", "OPEN"]),
    startsAt: bishkekDate,
    endsAt: bishkekDate.optional(),
    maxCompletions: int(1, 100),
    audience: z.enum(["ALL", "SCHOOLS", "PARLIAMENTS", "DISTRICT"]),
    districtId: optId,
    requireText: z.boolean(),
    requirePhoto: z.boolean(),
    requireVideo: z.boolean(),
    minPhotos: int(0, 10),
    status: z.enum(["DRAFT", "PUBLISHED", "FINISHED", "ARCHIVED"]),
  })
  .refine((t) => t.kind === "OPEN" || (t.endsAt && t.endsAt > t.startsAt), { message: "endsAt", path: ["endsAt"] })
  .refine((t) => t.audience !== "DISTRICT" || !!t.districtId, { message: "districtId", path: ["districtId"] });

export async function saveTaskAction(_: FormState, fd: FormData): Promise<FormState> {
  let created = false;
  try {
    const actor = await requireAdmin();
    const parsed = taskSchema.safeParse(fields(fd, ["requireText", "requirePhoto", "requireVideo"]));
    if (!parsed.success) throw new FormError(parsed.error.issues[0]?.path[0] === "endsAt" ? "ENDS_AT" : parsed.error.issues[0]?.path[0] === "districtId" ? "DISTRICT_REQUIRED" : "INVALID");
    const { id: taskId, ...data } = parsed.data;
    const level = await db.level.findUnique({ where: { id: data.levelId } });
    if (!level) throw new FormError("INVALID");
    const payload = {
      ...data,
      points: data.points ?? level.basePoints,
      endsAt: data.kind === "OPEN" ? null : (data.endsAt ?? null),
      districtId: data.audience === "DISTRICT" ? data.districtId : null,
      minPhotos: data.requirePhoto ? Math.max(1, data.minPhotos) : 0,
    };
    await db.$transaction(async (tx) => {
      if (taskId) {
        const before = await tx.task.findUnique({ where: { id: taskId } });
        if (!before) throw new FormError("NOT_FOUND");
        // Баллы задания не меняются задним числом для уже принятых отчётов — записи остаются как были.
        await tx.task.update({ where: { id: taskId }, data: payload });
        await audit(tx, { userId: actor.id, action: "task.update", entity: "Task", entityId: taskId, before, after: payload });
      } else {
        const season = await tx.season.findFirst({ where: { status: "ACTIVE" }, orderBy: { startsAt: "desc" } });
        if (!season) throw new FormError("NO_SEASON");
        const task = await tx.task.create({ data: { ...payload, seasonId: season.id } });
        await audit(tx, { userId: actor.id, action: "task.create", entity: "Task", entityId: task.id, after: payload });
        created = true;
      }
    });
    refresh("tasks", "catalog");
  } catch (e) {
    return toFormError(e);
  }
  // Новое задание — назад к списку (redirect вне try: он работает через исключение)
  if (created) return localizedRedirect("/admin/tasks");
  return ok();
}

export async function setTaskStatusAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ id, status: z.enum(["DRAFT", "PUBLISHED", "FINISHED", "ARCHIVED"]) }).parse(fields(fd));
    await db.$transaction(async (tx) => {
      const before = await tx.task.findUnique({ where: { id: input.id }, select: { status: true } });
      if (!before) throw new FormError("NOT_FOUND");
      await tx.task.update({ where: { id: input.id }, data: { status: input.status } });
      await audit(tx, { userId: actor.id, action: "task.status", entity: "Task", entityId: input.id, before, after: { status: input.status } });
    });
    refresh("tasks", "catalog");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

/* ---------- Новости и страницы ---------- */

const newsSchema = z.object({
  id: optId,
  titleKy: text(3, 200).transform(clean),
  titleRu: text(3, 200).transform(clean),
  bodyKy: text(10, 20000).transform(cleanMultiline),
  bodyRu: text(10, 20000).transform(cleanMultiline),
  published: z.boolean(),
});

export async function saveNewsAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const { id: newsId, published, ...data } = newsSchema.parse(fields(fd, ["published"]));
    await db.$transaction(async (tx) => {
      const before = newsId ? await tx.news.findUnique({ where: { id: newsId } }) : null;
      if (newsId && !before) throw new FormError("NOT_FOUND");
      const publishedAt = published ? (before?.publishedAt ?? new Date()) : null;
      const saved = newsId
        ? await tx.news.update({ where: { id: newsId }, data: { ...data, publishedAt } })
        : await tx.news.create({ data: { ...data, publishedAt } });
      await audit(tx, { userId: actor.id, action: newsId ? "news.update" : "news.create", entity: "News", entityId: saved.id, before, after: { ...data, publishedAt } });
    });
    refresh("news");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

export async function deleteNewsAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ id }).parse(fields(fd));
    await db.$transaction(async (tx) => {
      const before = await tx.news.delete({ where: { id: input.id } });
      await audit(tx, { userId: actor.id, action: "news.delete", entity: "News", entityId: input.id, before });
    });
    refresh("news");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

export async function savePageAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z
      .object({ slug: z.enum(["about"]), bodyKy: text(10, 20000).transform(cleanMultiline), bodyRu: text(10, 20000).transform(cleanMultiline) })
      .parse(fields(fd));
    await db.$transaction(async (tx) => {
      const before = await tx.page.findUnique({ where: { slug: input.slug } });
      await tx.page.upsert({ where: { slug: input.slug }, create: input, update: { bodyKy: input.bodyKy, bodyRu: input.bodyRu } });
      await audit(tx, { userId: actor.id, action: "page.update", entity: "Page", entityId: input.slug, before, after: input });
    });
    refresh("news", "catalog");
    revalidatePath("/[locale]/about", "page");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

/* ---------- Сезоны ---------- */

const seasonSchema = z
  .object({ id: optId, name: text(3, 60).transform(clean), startsAt: bishkekDate, endsAt: bishkekDate, speedBonus: z.boolean() })
  .refine((s) => s.endsAt > s.startsAt, { path: ["endsAt"] });

export async function saveSeasonAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const parsed = seasonSchema.safeParse(fields(fd, ["speedBonus"]));
    if (!parsed.success) throw new FormError(parsed.error.issues[0]?.path[0] === "endsAt" ? "ENDS_AT" : "INVALID");
    const { id: seasonId, ...data } = parsed.data;
    await db.$transaction(async (tx) => {
      const before = seasonId ? await tx.season.findUnique({ where: { id: seasonId } }) : null;
      const saved = seasonId ? await tx.season.update({ where: { id: seasonId }, data }) : await tx.season.create({ data });
      await audit(tx, { userId: actor.id, action: seasonId ? "season.update" : "season.create", entity: "Season", entityId: saved.id, before, after: data });
    });
    refresh("rating", "catalog");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

/** Активный сезон один: при запуске нового текущий завершается. */
export async function activateSeasonAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ id }).parse(fields(fd));
    await db.$transaction(async (tx) => {
      const prev = await tx.season.findMany({ where: { status: "ACTIVE", id: { not: input.id } }, select: { id: true } });
      await tx.season.updateMany({ where: { id: { in: prev.map((p) => p.id) } }, data: { status: "FINISHED" } });
      await tx.season.update({ where: { id: input.id }, data: { status: "ACTIVE" } });
      await audit(tx, { userId: actor.id, action: "season.activate", entity: "Season", entityId: input.id, after: { finished: prev.map((p) => p.id) } });
    });
    refresh("rating", "catalog", "tasks", "feed");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

export async function finishSeasonAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ id }).parse(fields(fd));
    await db.$transaction(async (tx) => {
      await tx.season.update({ where: { id: input.id }, data: { status: "FINISHED" } });
      await audit(tx, { userId: actor.id, action: "season.finish", entity: "Season", entityId: input.id });
    });
    refresh("rating", "catalog", "tasks");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

/** Правило 7: заморозка публичного рейтинга на дату (пусто — снять заморозку). */
export async function freezeRatingAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ id, frozenFrom: bishkekDate.optional() }).parse(fields(fd));
    await db.$transaction(async (tx) => {
      const before = await tx.season.findUnique({ where: { id: input.id }, select: { ratingFrozenFrom: true } });
      if (!before) throw new FormError("NOT_FOUND");
      const ratingFrozenFrom = input.frozenFrom ?? null;
      await tx.season.update({ where: { id: input.id }, data: { ratingFrozenFrom } });
      await audit(tx, { userId: actor.id, action: "season.freeze", entity: "Season", entityId: input.id, before, after: { ratingFrozenFrom } });
    });
    refresh("rating");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

/* ---------- Справочники ---------- */

const catalog = {
  district: z.object({ id: optId, nameKy: text(2, 80).transform(clean), nameRu: text(2, 80).transform(clean), order: int(0, 999) }),
  school: z.object({ id: optId, name: text(3, 160).transform(clean), type: z.enum(["SCHOOL", "PARLIAMENT"]), districtId: id }),
  category: z.object({
    id: optId,
    nameKy: text(2, 80).transform(clean),
    nameRu: text(2, 80).transform(clean),
    icon: z.enum(CATEGORY_ICONS),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    order: int(0, 999),
  }),
  level: z.object({
    id: optId,
    name: text(2, 40).transform(clean),
    nameKy: text(2, 80).transform(clean),
    nameRu: text(2, 80).transform(clean),
    basePoints: int(1, 1000),
    order: int(0, 999),
  }),
} as const;

type Kind = keyof typeof catalog;
const kindSchema = z.enum(["district", "school", "category", "level"]);

function delegate(kind: Kind) {
  // Общий интерфейс create/update/delete для четырёх справочников
  return db[kind] as unknown as {
    create(a: { data: object }): Promise<{ id: string }>;
    update(a: { where: { id: string }; data: object }): Promise<{ id: string }>;
    delete(a: { where: { id: string } }): Promise<object>;
  };
}

export async function saveCatalogAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const raw = fields(fd);
    const kind = kindSchema.parse(raw.kind);
    const { id: itemId, ...data } = catalog[kind].parse(raw);
    // На цвете категории пишется белый текст — слишком светлый цвет не пропускаем
    if (kind === "category" && "color" in data && !readableWithWhite(String(data.color))) throw new FormError("LOW_CONTRAST");
    const d = delegate(kind);
    const saved = itemId ? await d.update({ where: { id: itemId }, data }) : await d.create({ data });
    await db.$transaction((tx) => audit(tx, { userId: actor.id, action: `${kind}.${itemId ? "update" : "create"}`, entity: kind, entityId: saved.id, after: data }));
    refresh("catalog", "tasks", "rating", "teams");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

/** Удаление возможно, только если запись нигде не используется (иначе IN_USE). */
export async function deleteCatalogAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ kind: kindSchema, id }).parse(fields(fd));
    await delegate(input.kind).delete({ where: { id: input.id } });
    await db.$transaction((tx) => audit(tx, { userId: actor.id, action: `${input.kind}.delete`, entity: input.kind, entityId: input.id }));
    refresh("catalog", "tasks", "rating", "teams");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

/* ---------- Сообщения с формы «Контакты» ---------- */

export async function setMessageHandledAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ id, handled: z.enum(["1", "0"]) }).parse(fields(fd));
    await db.$transaction(async (tx) => {
      const handled = input.handled === "1";
      const { count } = await tx.contactMessage.updateMany({ where: { id: input.id }, data: { handledAt: handled ? new Date() : null } });
      if (!count) throw new FormError("NOT_FOUND");
      await audit(tx, { userId: actor.id, action: handled ? "message.handled" : "message.reopen", entity: "ContactMessage", entityId: input.id });
    });
    revalidatePath("/[locale]/admin", "layout");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}

/** В журнал текст и контакты не копируем: удаление должно убирать личные данные. */
export async function deleteMessageAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const actor = await requireAdmin();
    const input = z.object({ id }).parse(fields(fd));
    await db.$transaction(async (tx) => {
      const { count } = await tx.contactMessage.deleteMany({ where: { id: input.id } });
      if (!count) throw new FormError("NOT_FOUND");
      await audit(tx, { userId: actor.id, action: "message.delete", entity: "ContactMessage", entityId: input.id });
    });
    revalidatePath("/[locale]/admin", "layout");
    return ok();
  } catch (e) {
    return toFormError(e);
  }
}
