import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Check, Field } from "@/components/admin/ui";
import type { Task } from "@/generated/prisma/client";
import { saveTaskAction } from "@/lib/actions/admin-content";
import { toBishkekInput } from "@/lib/admin/form";
import { db } from "@/lib/db";
import { loc } from "@/lib/i18n-helpers";

/** Форма задания (создание и редактирование) — серверный компонент, проверка на сервере. */
export async function TaskForm({ task, categoryId }: { task?: Task | null; categoryId?: string }) {
  const [t, e, locale, categories, levels, districts] = await Promise.all([
    getTranslations("admin"),
    getTranslations("enums"),
    getLocale(),
    db.category.findMany({ orderBy: { order: "asc" } }),
    db.level.findMany({ orderBy: { order: "asc" } }),
    db.district.findMany({ orderBy: { order: "asc" } }),
  ]);
  return (
    <ActionForm action={saveTaskAction} submitLabel={task ? t("save") : t("create")} variant="accent" className="grid grid-cols-1 gap-5">
      {task && <input type="hidden" name="id" value={task.id} />}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label={t("fields.titleKy")}>
          <input name="titleKy" defaultValue={task?.titleKy} required minLength={3} maxLength={160} className="field" />
        </Field>
        <Field label={t("fields.titleRu")}>
          <input name="titleRu" defaultValue={task?.titleRu} required minLength={3} maxLength={160} className="field" />
        </Field>
        <Field label={t("fields.descriptionKy")}>
          <textarea name="descriptionKy" defaultValue={task?.descriptionKy} required minLength={10} maxLength={4000} rows={5} className="field" />
        </Field>
        <Field label={t("fields.descriptionRu")}>
          <textarea name="descriptionRu" defaultValue={task?.descriptionRu} required minLength={10} maxLength={4000} rows={5} className="field" />
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("fields.category")}>
          <select name="categoryId" defaultValue={task?.categoryId ?? categories.find((x) => x.id === categoryId)?.id} className="field">
            {categories.map((x) => <option key={x.id} value={x.id}>{loc(x, "name", locale)}</option>)}
          </select>
        </Field>
        <Field label={t("fields.level")}>
          <select name="levelId" defaultValue={task?.levelId} className="field">
            {levels.map((x) => <option key={x.id} value={x.id}>{loc(x, "name", locale)} · {x.basePoints}</option>)}
          </select>
        </Field>
        <Field label={t("fields.points")} hint={t("tasks.pointsHint")}>
          <input name="points" type="number" min={1} max={1000} defaultValue={task?.points} className="field tnum" />
        </Field>
        <Field label={t("fields.status")}>
          <select name="status" defaultValue={task?.status ?? "DRAFT"} className="field">
            {(["DRAFT", "PUBLISHED", "FINISHED", "ARCHIVED"] as const).map((s) => <option key={s} value={s}>{e(`taskStatus.${s}`)}</option>)}
          </select>
        </Field>
        <Field label={t("fields.kind")}>
          <select name="kind" defaultValue={task?.kind ?? "DEADLINE"} className="field">
            <option value="DEADLINE">{e("taskKind.DEADLINE")}</option>
            <option value="OPEN">{e("taskKind.OPEN")}</option>
          </select>
        </Field>
        <Field label={t("fields.startsAt")}>
          <input name="startsAt" type="datetime-local" required defaultValue={toBishkekInput(task?.startsAt ?? new Date())} className="field" />
        </Field>
        <Field label={t("fields.endsAt")} hint={t("tasks.endsHint")}>
          <input name="endsAt" type="datetime-local" defaultValue={toBishkekInput(task?.endsAt)} className="field" />
        </Field>
        <Field label={t("fields.maxCompletions")}>
          <input name="maxCompletions" type="number" min={1} max={100} required defaultValue={task?.maxCompletions ?? 1} className="field tnum" />
        </Field>
        <Field label={t("fields.audience")}>
          <select name="audience" defaultValue={task?.audience ?? "ALL"} className="field">
            {(["ALL", "SCHOOLS", "PARLIAMENTS", "DISTRICT"] as const).map((a) => <option key={a} value={a}>{e(`audience.${a}`)}</option>)}
          </select>
        </Field>
        <Field label={t("fields.district")} hint={t("tasks.districtHint")}>
          <select name="districtId" defaultValue={task?.districtId ?? ""} className="field">
            <option value="">—</option>
            {districts.map((x) => <option key={x.id} value={x.id}>{loc(x, "name", locale)}</option>)}
          </select>
        </Field>
        <Field label={t("fields.minPhotos")}>
          <input name="minPhotos" type="number" min={0} max={10} required defaultValue={task?.minPhotos ?? 1} className="field tnum" />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Check name="requireText" label={t("tasks.requireText")} defaultChecked={task?.requireText ?? true} />
        <Check name="requirePhoto" label={t("tasks.requirePhoto")} defaultChecked={task?.requirePhoto ?? true} />
        <Check name="requireVideo" label={t("tasks.requireVideo")} defaultChecked={task?.requireVideo ?? false} />
      </div>
    </ActionForm>
  );
}
