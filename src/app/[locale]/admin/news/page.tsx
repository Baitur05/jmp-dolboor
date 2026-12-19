import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Check, Editor, Field, Section, Title } from "@/components/admin/ui";
import type { News } from "@/generated/prisma/client";
import { deleteNewsAction, saveNewsAction, savePageAction } from "@/lib/actions/admin-content";
import { db } from "@/lib/db";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";

async function NewsFields({ news }: { news?: News }) {
  const t = await getTranslations("admin");
  return (
    <>
      {news && <input type="hidden" name="id" value={news.id} />}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label={t("fields.titleKy")}>
          <input name="titleKy" defaultValue={news?.titleKy} required minLength={3} maxLength={200} className="field" />
        </Field>
        <Field label={t("fields.titleRu")}>
          <input name="titleRu" defaultValue={news?.titleRu} required minLength={3} maxLength={200} className="field" />
        </Field>
        <Field label={t("fields.bodyKy")}>
          <textarea name="bodyKy" defaultValue={news?.bodyKy} required minLength={10} rows={6} className="field" />
        </Field>
        <Field label={t("fields.bodyRu")}>
          <textarea name="bodyRu" defaultValue={news?.bodyRu} required minLength={10} rows={6} className="field" />
        </Field>
      </div>
      <Check name="published" label={t("news.published")} defaultChecked={news ? !!news.publishedAt : true} />
    </>
  );
}

export default async function AdminNewsPage() {
  await requireAdminPage();
  const [t, locale, news, about] = await Promise.all([
    getTranslations("admin"),
    getLocale(),
    db.news.findMany({ orderBy: { createdAt: "desc" } }),
    db.page.findUnique({ where: { slug: "about" } }),
  ]);
  return (
    <div className="grid grid-cols-1 gap-6">
      <Title>{t("nav.news")}</Title>
      <Section title={t("news.create")}>
        <ActionForm action={saveNewsAction} submitLabel={t("create")} variant="accent" resetOnSuccess>
          <NewsFields />
        </ActionForm>
      </Section>
      <ul className="grid grid-cols-1 gap-3">
        {news.map((n) => (
          <li key={n.id} className="panel p-4 sm:p-5">
            <Editor
              summary={
                <span className="min-w-0">
                  <span className="block font-bold">{loc(n, "title", locale)}</span>
                  <span className="block text-sm text-muted">
                    {n.publishedAt ? formatDate(n.publishedAt, locale) : t("news.draft")}
                  </span>
                </span>
              }
            >
              <ActionForm action={saveNewsAction} submitLabel={t("save")}>
                <NewsFields news={n} />
              </ActionForm>
              <div className="mt-3">
                <ActionForm action={deleteNewsAction} submitLabel={t("delete")} variant="danger" confirm={t("news.deleteConfirm")}>
                  <input type="hidden" name="id" value={n.id} />
                </ActionForm>
              </div>
            </Editor>
          </li>
        ))}
      </ul>
      <Section title={t("news.about")}>
        <ActionForm action={savePageAction} submitLabel={t("save")}>
          <input type="hidden" name="slug" value="about" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label={t("fields.bodyKy")}>
              <textarea name="bodyKy" defaultValue={about?.bodyKy} required minLength={10} rows={10} className="field" />
            </Field>
            <Field label={t("fields.bodyRu")}>
              <textarea name="bodyRu" defaultValue={about?.bodyRu} required minLength={10} rows={10} className="field" />
            </Field>
          </div>
        </ActionForm>
      </Section>
    </div>
  );
}
