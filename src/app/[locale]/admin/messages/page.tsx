import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/admin/ActionForm";
import { Title } from "@/components/admin/ui";
import { Link } from "@/i18n/navigation";
import { deleteMessageAction, setMessageHandledAction } from "@/lib/actions/admin-content";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/i18n-helpers";
import { requireAdminPage } from "@/lib/queries/admin";

const PAGE = 30;

/** Почта или телефон — сразу ссылкой; остальное (например, @telegram) — текстом. */
function contactHref(contact: string) {
  if (/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(contact)) return `mailto:${contact}`;
  const digits = contact.replace(/[\s()-]/g, "");
  return /^\+?\d{6,15}$/.test(digits) ? `tel:${digits}` : null;
}

/** Сообщения с публичной формы «Контакты». */
export default async function AdminMessagesPage({ searchParams }: PageProps<"/[locale]/admin/messages">) {
  await requireAdminPage();
  const sp = await searchParams;
  const handled = sp.filter === "handled";
  const page = Math.max(0, Math.min(1000, Math.trunc(Number(sp.page)) || 0));
  const [t, c, locale, rows, fresh, done] = await Promise.all([
    getTranslations("admin"),
    getTranslations("common"),
    getLocale(),
    db.contactMessage.findMany({
      where: { handledAt: handled ? { not: null } : null },
      orderBy: { createdAt: "desc" },
      skip: page * PAGE,
      take: PAGE + 1,
    }),
    db.contactMessage.count({ where: { handledAt: null } }),
    db.contactMessage.count({ where: { handledAt: { not: null } } }),
  ]);
  const query = (p: number) => ({ ...(handled ? { filter: "handled" } : {}), ...(p ? { page: p } : {}) });
  return (
    <div>
      <Title>{t("nav.messages")}</Title>
      <nav className="mb-4 flex gap-2 overflow-x-auto pb-1" aria-label={t("nav.messages")}>
        <Link href="/admin/messages" aria-current={!handled ? "page" : undefined} className={`shrink-0 ${!handled ? "btn-primary" : "btn-ghost"}`}>
          {t("messages.new")} <span className="tnum ml-1">{fresh}</span>
        </Link>
        <Link href={{ pathname: "/admin/messages", query: { filter: "handled" } }} aria-current={handled ? "page" : undefined} className={`shrink-0 ${handled ? "btn-primary" : "btn-ghost"}`}>
          {t("messages.handled")} <span className="tnum ml-1">{done}</span>
        </Link>
      </nav>
      {rows.length === 0 && <p className="panel p-6 text-muted">{t("messages.empty")}</p>}
      <ul className="grid grid-cols-1 gap-3">
        {rows.slice(0, PAGE).map((m) => {
          const href = contactHref(m.contact);
          return (
            <li key={m.id} className="panel p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="min-w-0 break-words text-lg font-bold">{m.name}</h2>
                <span className="text-muted">{formatDate(m.createdAt, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              </div>
              {href ? (
                <a href={href} className="inline-flex min-h-11 items-center break-all underline">{m.contact}</a>
              ) : (
                <p className="break-words py-2">{m.contact}</p>
              )}
              <p className="whitespace-pre-wrap break-words">{m.message}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <ActionForm action={setMessageHandledAction} submitLabel={handled ? t("messages.reopen") : t("messages.markHandled")} variant={handled ? "ghost" : "primary"}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="handled" value={handled ? "0" : "1"} />
                </ActionForm>
                <ActionForm action={deleteMessageAction} submitLabel={t("delete")} variant="danger" confirm={t("messages.deleteConfirm")}>
                  <input type="hidden" name="id" value={m.id} />
                </ActionForm>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex justify-between">
        {page > 0 ? <Link href={{ pathname: "/admin/messages", query: query(page - 1) }} className="btn-ghost">← {c("prev")}</Link> : <span />}
        {rows.length > PAGE && <Link href={{ pathname: "/admin/messages", query: query(page + 1) }} className="btn-ghost">{c("next")} →</Link>}
      </div>
    </div>
  );
}
