import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Field } from "@/components/admin/ui";
import { deleteCatalogAction, saveCatalogAction } from "@/lib/actions/admin-content";

export type CatalogKind = "district" | "school" | "category" | "level";

/** Форма записи справочника: без id — создание, с id — изменение. */
export async function CatalogForm({ kind, id, children }: { kind: CatalogKind; id?: string; children: React.ReactNode }) {
  const t = await getTranslations("admin");
  return (
    <ActionForm action={saveCatalogAction} submitLabel={id ? t("save") : t("create")} resetOnSuccess={!id} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
      <input type="hidden" name="kind" value={kind} />
      {id && <input type="hidden" name="id" value={id} />}
      {children}
    </ActionForm>
  );
}

/** Удаление: запись, которая используется, удалить нельзя. */
export async function CatalogDelete({ kind, id, used }: { kind: CatalogKind; id: string; used: number }) {
  const t = await getTranslations("admin");
  if (used > 0) return <p className="mt-3 text-sm text-muted">{t("catalog.inUse", { count: used })}</p>;
  return (
    <div className="mt-3">
      <ActionForm action={deleteCatalogAction} submitLabel={t("delete")} variant="danger" wide={false} confirm={t("catalog.deleteConfirm")}>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={id} />
      </ActionForm>
    </div>
  );
}

export async function NameFields({ value }: { value?: { nameKy: string; nameRu: string } }) {
  const t = await getTranslations("admin");
  return (
    <>
      <Field label={t("fields.nameKy")}>
        <input name="nameKy" defaultValue={value?.nameKy} required minLength={2} maxLength={80} className="field" />
      </Field>
      <Field label={t("fields.nameRu")}>
        <input name="nameRu" defaultValue={value?.nameRu} required minLength={2} maxLength={80} className="field" />
      </Field>
    </>
  );
}

export async function OrderField({ value = 0 }: { value?: number }) {
  const t = await getTranslations("admin");
  return (
    <Field label={t("fields.order")}>
      <input name="order" type="number" min={0} max={999} defaultValue={value} className="field tnum" />
    </Field>
  );
}
