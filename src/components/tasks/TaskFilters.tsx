import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { loc } from "@/lib/i18n-helpers";

type Opt = { id: string; nameKy: string; nameRu: string };

/** Вкладки «С дедлайном / Открытые» + фильтры категории и уровня. Работает без JS (GET-форма). */
export async function TaskFilters({
  basePath,
  kind,
  category,
  level,
  categories,
  levels,
  counts,
}: {
  basePath: "/tasks" | "/cabinet/tasks";
  kind: "DEADLINE" | "OPEN";
  category: string;
  level: string;
  categories: Opt[];
  levels: Opt[];
  counts: { DEADLINE: number; OPEN: number };
}) {
  const t = await getTranslations("tasks");
  const c = await getTranslations("common");
  const r = await getTranslations("rating");
  const locale = await getLocale();
  const tabs = [
    { kind: "DEADLINE" as const, label: t("tabDeadline") },
    { kind: "OPEN" as const, label: t("tabOpen") },
  ];
  const keep = { ...(category ? { category } : {}), ...(level ? { level } : {}) };
  return (
    <div className="mt-8 grid grid-cols-1 gap-4">
      <div role="tablist" className="inline-flex w-full rounded-full border border-ink/10 bg-surface p-1 sm:w-fit">
        {tabs.map((tab) => {
          const active = tab.kind === kind;
          return (
            <Link
              key={tab.kind}
              role="tab"
              aria-selected={active}
              href={{ pathname: basePath, query: { ...keep, kind: tab.kind } }}
              className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-2 font-bold whitespace-nowrap sm:gap-2 transition-colors sm:flex-none sm:px-5 ${
                active ? "bg-ink text-white" : "text-muted hover:text-ink"
              }`}
            >
              {tab.label}
              <span className={`tnum rounded-full px-1.5 text-sm sm:px-2 ${active ? "bg-accent text-accent-ink" : "bg-ink/5"}`}>{counts[tab.kind]}</span>
            </Link>
          );
        })}
      </div>
      <form method="get" className="panel grid grid-cols-1 gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:p-5">
        <input type="hidden" name="kind" value={kind} />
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
