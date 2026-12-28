import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrnamentRule } from "@/components/brand/Motifs";
import { Link } from "@/i18n/navigation";
import { logoutAction } from "@/lib/actions/auth";
import { auth } from "@/lib/auth";
import { isStaff } from "@/lib/permissions";
import { safeNextPath } from "@/lib/safe-redirect";
import { getActor } from "@/lib/session";
import { LoginForm } from "./LoginForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("title"), robots: { index: false } };
}

export default async function LoginPage({ params, searchParams }: PageProps<"/[locale]/login">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const [t, n, actor] = await Promise.all([getTranslations("auth"), getTranslations("nav"), getActor()]);
  const name = actor ? (await auth())?.user?.name : null;
  const next = safeNextPath(sp.next) ?? undefined;
  return (
    <section className="container-page grid max-w-md py-10">
      <h1 className="text-3xl font-extrabold">{t("title")}</h1>
      <p className="mt-2 text-muted">{actor ? t("loggedInAs", { name: name ?? "" }) : t("lead")}</p>
      <OrnamentRule className="my-6" />
      {sp.error === "forbidden" && (
        <p role="alert" className="mb-4 rounded-md border border-warning/40 bg-warning/5 p-3 text-warning">
          {actor ? t("forbiddenHere") : t("forbidden")}
        </p>
      )}
      {actor ? (
        <div className="flex flex-wrap gap-3">
          <Link href={isStaff(actor) ? "/admin" : "/cabinet"} className="btn-primary">{isStaff(actor) ? t("toAdmin") : t("toCabinet")}</Link>
          <form action={logoutAction}>
            <button type="submit" className="btn-ghost">{n("logout")}</button>
          </form>
        </div>
      ) : (
        <LoginForm next={next} />
      )}
    </section>
  );
}
