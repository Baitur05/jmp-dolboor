import { Link } from "@/i18n/navigation";

export type TaskTab = { key: string; label: string; count: number; query: Record<string, string> };

/** Переключатель разделов списка заданий. Обычные ссылки: работает без JS, на узком экране листается вбок. */
export function TaskTabs({ pathname, tabs, current, label }: { pathname: "/tasks" | "/cabinet/tasks" | "/admin/tasks"; tabs: TaskTab[]; current: string; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex w-full overflow-x-auto rounded-full border border-ink/10 bg-surface p-1 [scrollbar-width:none] sm:w-fit sm:max-w-full">
      {tabs.map((tab) => {
        const active = tab.key === current;
        return (
          <Link
            key={tab.key}
            role="tab"
            aria-selected={active}
            href={{ pathname, query: tab.query }}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-2 font-bold whitespace-nowrap sm:gap-2 transition-colors sm:flex-none sm:px-5 ${
              active ? "bg-ink text-white" : "text-muted hover:text-ink"
            }`}
          >
            {tab.label}
            <span className={`tnum rounded-full px-1.5 text-sm sm:px-2 ${active ? "bg-accent text-accent-ink" : "bg-ink/5"}`}>{tab.count}</span>
          </Link>
        );
      })}
    </div>
  );
}
