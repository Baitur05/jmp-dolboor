import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Editor, Field, Section, Title } from "@/components/admin/ui";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { deleteCatalogAction, saveCatalogAction } from "@/lib/actions/admin-content";
import { db } from "@/lib/db";
import { loc } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";

const ICONS = ["leaf", "run", "book", "hands", "camera", "yurt"] as const;
type Kind = "district" | "school" | "category" | "level";

export default async function AdminCatalogPage() {
  await requireAdminPage();
  const [t, e, locale, districts, schools, categories, levels] = await Promise.all([
    getTranslations("admin"),
    getTranslations("enums"),
    getLocale(),
    db.district.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { schools: true } } } }),
    db.school.findMany({ orderBy: { name: "asc" }, include: { district: true, _count: { select: { teams: true } } } }),
    db.category.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { tasks: true } } } }),
    db.level.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { tasks: true } } } }),
  ]);

  const nameFields = (v?: { nameKy: string; nameRu: string }) => (
    <>
      <Field label={t("fields.nameKy")}>
        <input name="nameKy" defaultValue={v?.nameKy} required minLength={2} maxLength={80} className="field" />
      </Field>
      <Field label={t("fields.nameRu")}>
        <input name="nameRu" defaultValue={v?.nameRu} required minLength={2} maxLength={80} className="field" />
      </Field>
    </>
  );
  const order = (v?: number) => (
    <Field label={t("fields.order")}>
      <input name="order" type="number" min={0} max={999} defaultValue={v ?? 0} className="field tnum" />
    </Field>
  );
  const form = (kind: Kind, body: React.ReactNode, id?: string) => (
    <ActionForm action={saveCatalogAction} submitLabel={id ? t("save") : t("create")} resetOnSuccess={!id} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
      <input type="hidden" name="kind" value={kind} />
      {id && <input type="hidden" name="id" value={id} />}
      {body}
    </ActionForm>
  );
  const remove = (kind: Kind, id: string, used: number) =>
    used === 0 ? (
      <div className="mt-3">
        <ActionForm action={deleteCatalogAction} submitLabel={t("delete")} variant="danger" wide={false} confirm={t("catalog.deleteConfirm")}>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={id} />
        </ActionForm>
      </div>
    ) : (
      <p className="mt-3 text-sm text-muted">{t("catalog.inUse", { count: used })}</p>
    );
  const schoolBody = (s?: (typeof schools)[number]) => (
    <>
      <Field label={t("fields.name")} className="lg:col-span-2">
        <input name="name" defaultValue={s?.name} required minLength={3} maxLength={160} className="field" />
      </Field>
      <Field label={t("fields.type")}>
        <select name="type" defaultValue={s?.type ?? "SCHOOL"} className="field">
          <option value="SCHOOL">{e("schoolType.SCHOOL")}</option>
          <option value="PARLIAMENT">{e("schoolType.PARLIAMENT")}</option>
        </select>
      </Field>
      <Field label={t("fields.district")}>
        <select name="districtId" defaultValue={s?.districtId} className="field">
          {districts.map((d) => <option key={d.id} value={d.id}>{loc(d, "name", locale)}</option>)}
        </select>
      </Field>
    </>
  );
  const categoryBody = (c?: (typeof categories)[number]) => (
    <>
      {nameFields(c)}
      <Field label={t("fields.icon")}>
        <select name="icon" defaultValue={c?.icon ?? "leaf"} className="field">
          {ICONS.map((i) => <option key={i} value={i}>{i}</option>)}
        </select>
      </Field>
      <Field label={t("fields.color")} hint={t("catalog.colorHint")}>
        <input name="color" type="color" defaultValue={c?.color ?? "#11614a"} className="field h-12 p-1" />
      </Field>
      {order(c?.order)}
    </>
  );
  const levelBody = (l?: (typeof levels)[number]) => (
    <>
      <Field label={t("fields.code")}>
        <input name="name" defaultValue={l?.name} required minLength={2} maxLength={40} className="field" />
      </Field>
      {nameFields(l)}
      <Field label={t("fields.basePoints")}>
        <input name="basePoints" type="number" min={1} max={1000} defaultValue={l?.basePoints ?? 10} className="field tnum" />
      </Field>
      {order(l?.order)}
    </>
  );

  return (
    <div className="grid grid-cols-1 gap-6">
      <Title>{t("nav.catalog")}</Title>

      <Section title={t("catalog.districts")}>
        <ul className="mb-6 divide-y divide-ink/5">
          {districts.map((d) => (
            <li key={d.id} className="py-2">
              <Editor summary={<span className="font-semibold">{loc(d, "name", locale)}</span>}>
                {form("district", <>{nameFields(d)}{order(d.order)}</>, d.id)}
                {remove("district", d.id, d._count.schools)}
              </Editor>
            </li>
          ))}
        </ul>
        {form("district", <>{nameFields()}{order()}</>)}
      </Section>

      <Section title={t("catalog.schools")}>
        <ul className="mb-6 divide-y divide-ink/5">
          {schools.map((s) => (
            <li key={s.id} className="py-2">
              <Editor
                summary={
                  <span className="min-w-0">
                    <span className="block font-semibold">{s.name}</span>
                    <span className="block text-sm text-muted">
                      {e(`schoolType.${s.type}`)} · {loc(s.district, "name", locale)}
                    </span>
                  </span>
                }
              >
                {form("school", schoolBody(s), s.id)}
                {remove("school", s.id, s._count.teams)}
              </Editor>
            </li>
          ))}
        </ul>
        {form("school", schoolBody())}
      </Section>

      <Section title={t("catalog.categories")}>
        <ul className="mb-6 divide-y divide-ink/5">
          {categories.map((c) => (
            <li key={c.id} className="py-2">
              <Editor
                summary={
                  <span className="flex items-center gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white" style={{ background: c.color }}>
                      <CategoryIcon icon={c.icon} />
                    </span>
                    <span className="font-semibold">{loc(c, "name", locale)}</span>
                  </span>
                }
              >
                {form("category", categoryBody(c), c.id)}
                {remove("category", c.id, c._count.tasks)}
              </Editor>
            </li>
          ))}
        </ul>
        {form("category", categoryBody())}
      </Section>

      <Section title={t("catalog.levels")}>
        <ul className="mb-6 divide-y divide-ink/5">
          {levels.map((l) => (
            <li key={l.id} className="py-2">
              <Editor
                summary={
                  <span className="font-semibold">
                    {loc(l, "name", locale)} <span className="tnum text-muted">· {l.basePoints}</span>
                  </span>
                }
              >
                {form("level", levelBody(l), l.id)}
                {remove("level", l.id, l._count.tasks)}
              </Editor>
            </li>
          ))}
        </ul>
        {form("level", levelBody())}
      </Section>
    </div>
  );
}
