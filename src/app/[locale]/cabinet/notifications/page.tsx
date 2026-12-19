import { getLocale, getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/i18n-helpers";
import { requireCabinet } from "@/lib/queries/cabinet";
import { MarkRead } from "./MarkRead";

type Payload = Record<string, string | number | undefined>;

export default async function NotificationsPage() {
  const ctx = await requireCabinet();
  const [t, e, locale, items] = await Promise.all([
    getTranslations("cabinet.notifications"),
    getTranslations("enums"),
    getLocale(),
    db.notification.findMany({ where: { teamId: ctx.team.id }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  const text = (kind: string, p: Payload) => {
    const task = String((locale === "ru" ? p.taskRu : p.taskKy) ?? "");
    switch (kind) {
      case "review": {
        const base = t("review", { task, status: e(`submissionStatus.${p.status}`) });
        return p.points ? `${base} · ${t("reviewPoints", { points: Number(p.points) })}` : base;
      }
      case "appeal":
        return t("appeal", { task, status: e(`appealStatus.${p.status}`) });
      case "manual":
        return t("manual", { amount: `${Number(p.amount) > 0 ? "+" : ""}${p.amount}`, reason: String(p.reason ?? "") });
      case "badge":
        return t("badge", { badge: String((locale === "ru" ? p.badgeRu : p.badgeKy) ?? "") });
      default:
        return "";
    }
  };
  const unread = items.some((n) => !n.readAt);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="display text-4xl sm:text-5xl">{t("title")}</h1>
        {unread && <MarkRead />}
      </div>
      {items.length === 0 ? (
        <p className="panel mt-6 p-10 text-center text-muted">{t("none")}</p>
      ) : (
        <ul className="panel mt-6 divide-y divide-ink/5 overflow-hidden">
          {items.map((n) => (
            <li key={n.id} className={`flex gap-4 px-5 py-4 sm:px-6 ${n.readAt ? "text-muted" : "bg-accent/10"}`}>
              <span aria-hidden="true" className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${n.readAt ? "bg-line" : "live-dot bg-danger"}`} />
              <span>
                <span className={n.readAt ? "" : "font-semibold"}>{text(n.kind, n.payload as Payload)}</span>
                <span className="block text-sm text-muted">{formatDate(n.createdAt, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
