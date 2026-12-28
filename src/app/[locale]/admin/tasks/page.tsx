import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Title } from "@/components/admin/ui";
import { CategoryGroup } from "@/components/tasks/CategoryGroup";
import { TaskTabs } from "@/components/tasks/TaskTabs";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { Link } from "@/i18n/navigation";
import { setTaskStatusAction } from "@/lib/actions/admin-content";
import { db } from "@/lib/db";
import { taskState } from "@/lib/domain/tasks";
import { formatDate, loc } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";
import { getActiveSeasonRaw } from "@/lib/queries/rating";

const STATUSES = ["PUBLISHED", "DRAFT", "FINISHED", "ARCHIVED"] as const;
const NEXT: Record<string, "PUBLISHED" | "FINISHED" | "ARCHIVED" | null> = { DRAFT: "PUBLISHED", PUBLISHED: "FINISHED", FINISHED: "ARCHIVED", ARCHIVED: null };

export default async function AdminTasksPage({ searchParams }: PageProps<"/[locale]/admin/tasks">) {
  await requireAdminPage();
  const sp = await searchParams;
  const season = await getActiveSeasonRaw();
  const [t, e, locale, tasks, categories] = await Promise.all([
    getTranslations("admin"),
    getTranslations("enums"),
    getLocale(),
    db.task.findMany({
      where: season ? { seasonId: season.id } : {},
      orderBy: [{ status: "asc" }, { startsAt: "desc" }],
      include: { _count: { select: { submissions: true } } },
    }),
    db.category.findMany({ orderBy: { order: "asc" } }),
  ]);
  const status = STATUSES.find((s) => s === sp.status) ?? "";
  const list = tasks.filter((x) => !status || x.status === status);
  const groups = categories
    .map((category) => ({ category, tasks: list.filter((x) => x.categoryId === category.id) }))
    // Без фильтра показываем и пустые категории: в них тоже можно добавить задание
    .filter((g) => !status || g.tasks.length > 0);
  const tabs = [
    { key: "", label: t("tasks.all"), count: tasks.length, query: {} },
    ...STATUSES.map((s) => ({ key: s, label: e(`taskStatus.${s}`), count: tasks.filter((x) => x.status === s).length, query: { status: s } })),
  ];

  return (
    <div>
      <Title
        aside={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/categories" className="btn-ghost">+ {t("categories.new")}</Link>
            <Link href="/admin/tasks/new" className="btn-accent">+ {t("tasks.new")}</Link>
          </div>
        }
      >
        {t("nav.tasks")}
      </Title>
      <TaskTabs pathname="/admin/tasks" label={t("fields.status")} current={status} tabs={tabs} />
      {groups.length === 0 && <p className="panel mt-4 p-10 text-center text-muted">{t("tasks.emptyStatus")}</p>}
      {groups.map(({ category, tasks: items }) => (
        <CategoryGroup
          key={category.id}
          category={category}
          count={items.length}
          aside={
            <Link
              href={{ pathname: "/admin/tasks/new", query: { category: category.id } }}
              aria-label={t("tasks.addTo", { name: loc(category, "name", locale) })}
              className="link inline-flex min-h-11 shrink-0 items-center"
            >
              + {t("tasks.add")}
            </Link>
          }
        >
          {items.length === 0 ? (
            <p className="panel px-4 py-5 text-muted sm:px-6">{t("tasks.count", { count: 0 })}</p>
          ) : (
            <ul className="panel divide-y divide-ink/5 overflow-hidden">
              {items.map((task) => {
                const next = NEXT[task.status];
                const expired = task.status === "PUBLISHED" && taskState(task) === "finished";
                return (
                  <li key={task.id} className="grid gap-3 px-4 py-4 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:px-6">
                    <span className="hidden h-11 w-11 items-center justify-center rounded-2xl text-white sm:inline-flex" style={{ background: category.color }}>
                      <CategoryIcon icon={category.icon} />
                    </span>
                    <Link href={`/admin/tasks/${task.id}`} className="group min-w-0">
                      <span className="block font-bold group-hover:underline">{loc(task, "title", locale)}</span>
                      <span className="block text-sm text-muted">
                        {e(`taskStatus.${task.status}`)}
                        {expired ? `, ${t("tasks.expired")}` : ""} · {e(`taskKind.${task.kind}`)} · {task.points} · {task.endsAt ? formatDate(task.endsAt, locale) : "∞"} · {t("tasks.reports", { count: task._count.submissions })}
                      </span>
                    </Link>
                    {next && (
                      <ActionForm action={setTaskStatusAction} submitLabel={t(`tasks.to.${next}`)} variant="ghost" wide={false} className="grid grid-cols-1 gap-1">
                        <input type="hidden" name="id" value={task.id} />
                        <input type="hidden" name="status" value={next} />
                      </ActionForm>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CategoryGroup>
      ))}
    </div>
  );
}
