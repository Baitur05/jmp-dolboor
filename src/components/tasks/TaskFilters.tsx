import { getLocale, getTranslations } from "next-intl/server";
import { TaskTabs } from "@/components/tasks/TaskTabs";
import { TASK_STATES, type TaskState } from "@/lib/domain/tasks";
import { loc } from "@/lib/i18n-helpers";

type Opt = { id: string; nameKy: string; nameRu: string };
export type TaskKindFilter = "" | "DEADLINE" | "OPEN";

/** Вкладки «Идут / Завершены / Архив» + фильтры категории, типа и уровня. Работает без JS (GET-форма). */
export async function TaskFilters({
  basePath,
  state,
  kind,
  category,
  level,
  categories,
  levels,
  counts,
}: {
  basePath: "/tasks" | "/cabinet/tasks";
  state: TaskState;
  kind: TaskKindFilter;
  category: string;
  level: string;
  categories: Opt[];
  levels: Opt[];
  counts: Record<TaskState, number>;
}) {
  const [t, c, r, e, a, locale] = await Promise.all([
    getTranslations("tasks"),
    getTranslations("common"),
    getTranslations("rating"),
    getTranslations("enums"),
    getTranslations("admin.fields"),
    getLocale(),
  ]);
  const keep = { ...(category ? { category } : {}), ...(kind ? { kind } : {}), ...(level ? { level } : {}) };
  return (
    <div className="mt-8 grid grid-cols-1 gap-4">
      <TaskTabs
        pathname={basePath}
        label={t("title")}
        current={state}
        tabs={TASK_STATES.map((s) => ({ key: s, label: t(`state.${s}`), count: counts[s], query: { ...keep, state: s } }))}
      />
      <form method="get" className="panel grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <input type="hidden" name="state" value={state} />
        <div>
          <label htmlFor="tf-category" className="label">{c("category")}</label>
          <select id="tf-category" name="category" defaultValue={category} className="field">
            <option value="">{r("allCategories")}</option>
            {categories.map((x) => (
              <option key={x.id} value={x.id}>{loc(x, "name", locale)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="tf-kind" className="label">{a("kind")}</label>
          <select id="tf-kind" name="kind" defaultValue={kind} className="field">
            <option value="">{c("all")}</option>
            <option value="DEADLINE">{e("taskKind.DEADLINE")}</option>
            <option value="OPEN">{e("taskKind.OPEN")}</option>
          </select>
        </div>
        <div>
          <label htmlFor="tf-level" className="label">{c("level")}</label>
          <select id="tf-level" name="level" defaultValue={level} className="field">
            <option value="">{c("all")}</option>
            {levels.map((x) => (
              <option key={x.id} value={x.id}>{loc(x, "name", locale)}</option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" className="btn-primary w-full">{c("filter")}</button>
        </div>
      </form>
    </div>
  );
}
