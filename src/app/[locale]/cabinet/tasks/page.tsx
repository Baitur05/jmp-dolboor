import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CategoryGroup } from "@/components/tasks/CategoryGroup";
import { TaskFilters } from "@/components/tasks/TaskFilters";
import { TaskTiming } from "@/components/tasks/TaskTiming";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { closedReason, countStates, groupByCategory, parseKind, pickTaskState, taskState } from "@/lib/domain/tasks";
import { loc } from "@/lib/i18n-helpers";
import { getCabinetTasks, requireCabinet } from "@/lib/queries/cabinet";
import { getCategoriesWithCounts, getLevels } from "@/lib/queries/public";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function CabinetTasks({ searchParams }: PageProps<"/[locale]/cabinet/tasks">) {
  const ctx = await requireCabinet();
  const sp = await searchParams;
  const [t, p, locale, tasks, categories, levels] = await Promise.all([
    getTranslations("cabinet.tasks"),
    getTranslations("tasks"),
    getLocale(),
    getCabinetTasks(ctx),
    getCategoriesWithCounts(),
    getLevels(),
  ]);
  const category = categories.some((x) => x.id === one(sp.category)) ? one(sp.category) : "";
  const level = levels.some((x) => x.id === one(sp.level)) ? one(sp.level) : "";
  const kind = parseKind(one(sp.kind));
  const now = new Date();
  const matching = tasks.filter((x) => (!category || x.categoryId === category) && (!level || x.levelId === level) && (!kind || x.kind === kind));
  const counts = countStates(matching, now);
  const state = pickTaskState(one(sp.state), counts);
  const rank = (x: (typeof tasks)[number]) => (x.availability === "OK" ? 0 : x.inReview ? 1 : x.accepted ? 2 : 3);
  const list = matching.filter((x) => taskState(x, now) === state).sort((a, b) => rank(a) - rank(b));

  return (
    <div>
      <h1 className="display text-4xl sm:text-5xl">{t("title")}</h1>
      <TaskFilters basePath="/cabinet/tasks" state={state} kind={kind} category={category} level={level} categories={categories} levels={levels} counts={counts} />
      {list.length === 0 && <p className="panel mt-4 p-10 text-center text-muted">{p(`none.${state}`)}</p>}
      {groupByCategory(categories, list).map((g) => (
        <CategoryGroup key={g.category.id} category={g.category} count={g.tasks.length}>
          <ul className="panel divide-y divide-ink/5 overflow-hidden">
            {g.tasks.map((task) => {
              const state =
                task.availability === "OK"
                  ? { label: t("available"), cls: "bg-success/10 text-success" }
                  : task.inReview
                    ? { label: t("inReview"), cls: "bg-blue/10 text-blue" }
                    : task.accepted
                      ? { label: t("done"), cls: "bg-forest text-white" }
                      : { label: t(`reason.${closedReason(task) ?? task.availability}`), cls: "bg-ink/5 text-muted" };
              return (
                <li key={task.id}>
                  <Link href={`/cabinet/tasks/${task.id}`} className="group grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-2 px-4 py-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] transition-colors hover:bg-paper/70 sm:px-6">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: task.category.color }}>
                      <CategoryIcon icon={task.category.icon} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-lg font-bold leading-snug tracking-tight group-hover:underline">{loc(task, "title", locale)}</span>
                      <span className={`mt-2 inline-flex max-w-full rounded-full px-3 py-0.5 text-sm font-semibold ${state.cls}`}>{state.label}</span>
                    </span>
                    <span className="col-start-2 flex flex-wrap items-baseline gap-x-3 sm:col-start-3 sm:row-start-1 sm:block sm:text-right">
                      <span className="tnum display text-3xl sm:block sm:text-4xl">{task.points}</span>
                      <span className="text-sm text-muted sm:mt-2 sm:block">
                        <TaskTiming task={task} now={now} />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </CategoryGroup>
      ))}
    </div>
  );
}
