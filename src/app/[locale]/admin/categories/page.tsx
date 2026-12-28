import { getLocale, getTranslations } from "next-intl/server";
import { CatalogDelete, CatalogForm, NameFields, OrderField } from "@/components/admin/CatalogForm";
import { Editor, Field, Section, Title } from "@/components/admin/ui";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { db } from "@/lib/db";
import { CATEGORY_ICONS } from "@/lib/domain/categories";
import { loc } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";

export default async function AdminCategoriesPage() {
  await requireAdminPage();
  const [t, locale, categories] = await Promise.all([
    getTranslations("admin"),
    getLocale(),
    db.category.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { tasks: true } } } }),
  ]);
  // Новая категория встаёт в конец списка
  const nextOrder = Math.min(999, Math.max(-1, ...categories.map((c) => c.order)) + 1);

  const body = (c?: (typeof categories)[number]) => (
    <>
      <NameFields value={c} />
      <Field label={t("fields.color")}>
        <input name="color" type="color" defaultValue={c?.color ?? "#11614a"} className="field h-11 p-1" />
      </Field>
      <OrderField value={c?.order ?? nextOrder} />
      <p className="-mt-2 text-sm text-muted sm:col-span-2 lg:col-span-4">{t("catalog.colorHint")}</p>
      <fieldset className="sm:col-span-2 lg:col-span-4">
        <legend className="label mb-2">{t("fields.icon")}</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_ICONS.map((icon) => (
            <label
              key={icon}
              title={t(`categories.icons.${icon}`)}
              className="relative inline-flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl bg-paper text-ink transition-colors hover:bg-ink/10 has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue"
            >
              <input
                type="radio"
                name="icon"
                value={icon}
                required
                defaultChecked={icon === (c?.icon ?? "star")}
                aria-label={t(`categories.icons.${icon}`)}
                className="absolute inset-0 cursor-pointer appearance-none rounded-2xl outline-none"
              />
              <CategoryIcon icon={icon} className="pointer-events-none h-7 w-7" />
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );

  return (
    <div className="grid grid-cols-1 gap-6">
      <Title>{t("nav.categories")}</Title>

      <Section title={t("categories.new")}>
        <p className="-mt-2 mb-5 text-muted">{t("categories.lead")}</p>
        <CatalogForm kind="category">{body()}</CatalogForm>
      </Section>

      <Section title={t("categories.list")}>
        <ul className="divide-y divide-ink/5">
          {categories.map((c) => (
            <li key={c.id} className="py-2">
              <Editor
                summary={
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: c.color }}>
                      <CategoryIcon icon={c.icon} />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold">{loc(c, "name", locale)}</span>
                      <span className="block text-sm text-muted">{t("tasks.count", { count: c._count.tasks })}</span>
                    </span>
                  </span>
                }
              >
                <CatalogForm kind="category" id={c.id}>{body(c)}</CatalogForm>
                <CatalogDelete kind="category" id={c.id} used={c._count.tasks} />
              </Editor>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
