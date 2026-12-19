import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrnamentRule } from "@/components/brand/Motifs";
import { safeNextPath } from "@/lib/safe-redirect";
import { LoginForm } from "./LoginForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("title"), robots: { index: false } };
}

export default async function LoginPage({ params, searchParams }: PageProps<"/[locale]/login">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations("auth");
  const next = safeNextPath(sp.next) ?? undefined;
  return (
    <section className="container-page grid max-w-md py-10">
      <h1 className="text-3xl font-extrabold">{t("title")}</h1>
      <p className="mt-2 text-muted">{t("lead")}</p>
      <OrnamentRule className="my-6" />
      {sp.error === "forbidden" && (
        <p role="alert" className="mb-4 rounded-md border border-warning/40 bg-warning/5 p-3 text-warning">
          {t("forbidden")}
        </p>
      )}
      <LoginForm next={next} />
    </section>
  );
}
