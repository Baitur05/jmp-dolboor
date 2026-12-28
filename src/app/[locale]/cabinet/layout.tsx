import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MountainContour } from "@/components/brand/Motifs";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { TeamMark } from "@/components/ui/TeamMark";
import { logoutAction } from "@/lib/actions/auth";
import { db } from "@/lib/db";
import { requireCabinet } from "@/lib/queries/cabinet";
import { CabinetNav } from "./CabinetNav";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("cabinet");
  return { title: t("title"), robots: { index: false } };
}

export default async function CabinetLayout({ children, params }: LayoutProps<"/[locale]/cabinet">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireCabinet();
  const [t, n, e, unread] = await Promise.all([
    getTranslations("cabinet"),
    getTranslations("nav"),
    getTranslations("enums"),
    db.notification.count({ where: { teamId: ctx.team.id, readAt: null } }),
  ]);
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="relative overflow-hidden bg-night text-white">
          <MountainContour className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full text-white/10" />
          <div className="container-page relative flex items-center gap-4 pt-8 sm:pt-10">
            <TeamMark name={ctx.team.name} logoUrl={ctx.team.logoUrl} size={64} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold uppercase tracking-wider text-accent">{t("title")}</p>
              <p className="display truncate text-3xl sm:text-5xl">{ctx.team.name}</p>
              <p className="mt-1 truncate text-white/70">
                {ctx.team.schoolName} · {e(`role.${ctx.actor.role}`)}
              </p>
            </div>
            <form action={logoutAction} className="shrink-0">
              <button type="submit" className="btn min-h-11 border border-white/20 px-4 text-white hover:bg-white/10">{n("logout")}</button>
            </form>
          </div>
          <CabinetNav
            unread={unread}
            labels={{
              overview: t("nav.overview"),
              tasks: t("nav.tasks"),
              reports: t("nav.reports"),
              completed: t("nav.completed"),
              points: t("nav.points"),
              team: t("nav.team"),
              notifications: t("nav.notifications"),
              account: t("nav.account"),
            }}
          />
        </div>
        {ctx.team.status === "BLOCKED" && (
          <p className="container-page mt-6">
            <span className="block rounded-2xl border border-danger/30 bg-danger/5 p-4 text-danger">{t("overview.blocked")}</span>
          </p>
        )}
        <div className="container-page py-8 sm:py-10">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
