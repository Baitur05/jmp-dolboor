import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminNav, type AdminNavItem } from "@/components/admin/AdminNav";
import { MountainContour } from "@/components/brand/Motifs";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { logoutAction } from "@/lib/actions/auth";
import { db } from "@/lib/db";
import { getQueueCounts, requireStaffPage } from "@/lib/queries/admin";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("title"), robots: { index: false } };
}

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requireStaffPage();
  const isAdmin = actor.role === "ADMIN";
  const [t, e, counts, me, messages] = await Promise.all([
    getTranslations("admin"),
    getTranslations("enums"),
    getQueueCounts(actor),
    db.user.findUnique({ where: { id: actor.id }, select: { name: true } }),
    isAdmin ? db.contactMessage.count({ where: { handledAt: null } }) : 0,
  ]);
  const items: AdminNavItem[] = [
    { href: "/admin", label: t("nav.overview") },
    { href: "/admin/review", label: t("nav.review"), badge: counts.pending + counts.appeals },
    ...(isAdmin
      ? [
          { href: "/admin/points", label: t("nav.points") },
          { href: "/admin/teams", label: t("nav.teams") },
          { href: "/admin/tasks", label: t("nav.tasks") },
          { href: "/admin/categories", label: t("nav.categories") },
          { href: "/admin/news", label: t("nav.news") },
          { href: "/admin/seasons", label: t("nav.seasons") },
          { href: "/admin/catalog", label: t("nav.catalog") },
          { href: "/admin/users", label: t("nav.users") },
          { href: "/admin/data", label: t("nav.data") },
          { href: "/admin/messages", label: t("nav.messages"), badge: messages },
          { href: "/admin/audit", label: t("nav.audit") },
        ]
      : []),
    { href: "/admin/account", label: t("nav.account") },
  ];
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="relative overflow-hidden bg-night text-white">
          <MountainContour className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full text-white/10" />
          <div className="container-page relative flex flex-wrap items-end justify-between gap-4 pb-6 pt-8">
            <div className="min-w-0">
              <p className="text-sm font-semibold uppercase tracking-wider text-accent">{t("title")}</p>
              <p className="display truncate text-3xl sm:text-4xl">{me?.name}</p>
              <p className="mt-1 text-white/70">{e(`role.${actor.role}`)}</p>
            </div>
            <form action={logoutAction}>
              <button type="submit" className="btn min-h-11 border border-white/20 text-white hover:bg-white/10">
                {t("logout")}
              </button>
            </form>
          </div>
          <AdminNav items={items} label={t("title")} />
        </div>
        <div className="container-page py-8 sm:py-10">{children}</div>
      </main>
    </>
  );
}
