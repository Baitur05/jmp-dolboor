import { getLocale, getTranslations } from "next-intl/server";
import { Title } from "@/components/admin/ui";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";

const PAGE = 50;

/** Журнал действий: только чтение, записи не редактируются и не удаляются. */
export default async function AdminAuditPage({ searchParams }: PageProps<"/[locale]/admin/audit">) {
  await requireAdminPage();
  const sp = await searchParams;
  const entity = typeof sp.entity === "string" && /^[A-Za-z]{2,20}$/.test(sp.entity) ? sp.entity : undefined;
  const page = Math.max(0, Math.min(1000, Number(sp.page) || 0));
  const [t, c, locale, rows, entities] = await Promise.all([
    getTranslations("admin"),
    getTranslations("common"),
    getLocale(),
    db.auditLog.findMany({
      where: entity ? { entity } : {},
      orderBy: { createdAt: "desc" },
      skip: page * PAGE,
      take: PAGE + 1,
      include: { user: { select: { name: true } } },
    }),
    db.auditLog.groupBy({ by: ["entity"], _count: true, orderBy: { entity: "asc" } }),
  ]);
  const hasMore = rows.length > PAGE;
  const label = (action: string) => {
    const key = `audit.actions.${action.replaceAll(".", "_")}`;
    return t.has(key as "audit.actions.export") ? t(key as "audit.actions.export") : action;
  };
  const json = (v: unknown) => (v == null ? "" : JSON.stringify(v, null, 1).slice(0, 1500));
  return (
    <div>
      <Title>{t("nav.audit")}</Title>
      <nav className="mb-4 flex gap-2 overflow-x-auto pb-1">
        <Link href="/admin/audit" className={`shrink-0 ${!entity ? "btn-primary" : "btn-ghost"}`}>{c("all")}</Link>
        {entities.map((x) => (
          <Link key={x.entity} href={{ pathname: "/admin/audit", query: { entity: x.entity } }} className={`shrink-0 ${entity === x.entity ? "btn-primary" : "btn-ghost"}`}>
            {x.entity} <span className="tnum ml-1 text-sm opacity-70">{x._count}</span>
          </Link>
        ))}
      </nav>
      <ul className="panel divide-y divide-ink/5 overflow-hidden">
        {rows.slice(0, PAGE).map((r) => (
          <li key={r.id} className="px-5 py-3 sm:px-6">
            <details>
              <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 [&::-webkit-details-marker]:hidden">
                <span className="font-semibold">{label(r.action)}</span>
                <span className="rounded-full bg-ink/5 px-2 py-0.5 font-mono text-xs">{r.entity}</span>
                <span className="text-sm text-muted">
                  {r.user?.name ?? "—"} · {formatDate(r.createdAt, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </span>
              </summary>
              <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                {r.before != null && <pre className="overflow-x-auto rounded-xl bg-danger/5 p-3">{json(r.before)}</pre>}
                {r.after != null && <pre className="overflow-x-auto rounded-xl bg-success/5 p-3">{json(r.after)}</pre>}
              </div>
            </details>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-between">
        {page > 0 ? <Link href={{ pathname: "/admin/audit", query: { ...(entity ? { entity } : {}), page: page - 1 } }} className="btn-ghost">← {c("back")}</Link> : <span />}
        {hasMore && <Link href={{ pathname: "/admin/audit", query: { ...(entity ? { entity } : {}), page: page + 1 } }} className="btn-ghost">{c("more")} →</Link>}
      </div>
    </div>
  );
}
