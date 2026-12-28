import { getLocale, getTranslations } from "next-intl/server";
import { CatalogDelete, CatalogForm, NameFields, OrderField } from "@/components/admin/CatalogForm";
import { Editor, Field, Section, Title } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { loc } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";

export default async function AdminCatalogPage() {
  await requireAdminPage();
  const [t, e, locale, districts, schools, levels] = await Promise.all([
    getTranslations("admin"),
    getTranslations("enums"),
    getLocale(),
    db.district.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { schools: true } } } }),
    db.school.findMany({ orderBy: { name: "asc" }, include: { district: true, _count: { select: { teams: true } } } }),
    db.level.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { tasks: true } } } }),
  ]);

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
  const levelBody = (l?: (typeof levels)[number]) => (
    <>
      <Field label={t("fields.code")}>
        <input name="name" defaultValue={l?.name} required minLength={2} maxLength={40} className="field" />
      </Field>
      <NameFields value={l} />
      <Field label={t("fields.basePoints")}>
        <input name="basePoints" type="number" min={1} max={1000} defaultValue={l?.basePoints ?? 10} className="field tnum" />
      </Field>
      <OrderField value={l?.order} />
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
                <CatalogForm kind="district" id={d.id}><NameFields value={d} /><OrderField value={d.order} /></CatalogForm>
                <CatalogDelete kind="district" id={d.id} used={d._count.schools} />
              </Editor>
            </li>
          ))}
        </ul>
        <CatalogForm kind="district"><NameFields /><OrderField /></CatalogForm>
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
                <CatalogForm kind="school" id={s.id}>{schoolBody(s)}</CatalogForm>
                <CatalogDelete kind="school" id={s.id} used={s._count.teams} />
              </Editor>
            </li>
          ))}
        </ul>
        <CatalogForm kind="school">{schoolBody()}</CatalogForm>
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
                <CatalogForm kind="level" id={l.id}>{levelBody(l)}</CatalogForm>
                <CatalogDelete kind="level" id={l.id} used={l._count.tasks} />
              </Editor>
            </li>
          ))}
        </ul>
        <CatalogForm kind="level">{levelBody()}</CatalogForm>
      </Section>
    </div>
  );
}
