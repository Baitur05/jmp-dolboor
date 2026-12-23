import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ContactForm } from "./ContactForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("contacts");
  return { title: t("title") };
}

export default async function ContactsPage({ params }: PageProps<"/[locale]/contacts">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contacts");
  return (
    <div className="container-page grid gap-10 py-8 lg:grid-cols-2">
      <section>
        <h1 className="text-3xl font-extrabold sm:text-4xl">{t("title")}</h1>
        <p className="mt-2 text-muted">{t("lead")}</p>
        <address className="mt-6 text-lg not-italic">{t("address")}</address>
        <dl className="mt-4 grid gap-4">
          <div>
            <dt className="text-sm text-muted">{t("phone")}</dt>
            <dd><a className="link py-3" href="tel:+996000000000">+996 (000) 00-00-00</a></dd>
          </div>
          <div>
            <dt className="text-sm text-muted">{t("email")}</dt>
            <dd><a className="link py-3" href="mailto:info@jmp.kg">info@jmp.kg</a></dd>
          </div>
        </dl>
      </section>
      <section className="border-t-4 border-ink bg-surface p-5">
        <h2 className="text-xl font-bold">{t("formTitle")}</h2>
        <div className="mt-4">
          <ContactForm />
        </div>
      </section>
    </div>
  );
}
