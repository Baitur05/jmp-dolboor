import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("common");
  return (
    <div className="container-page py-16">
      <h1 className="text-3xl font-extrabold">{t("notFound")}</h1>
      <p className="mt-2 text-muted">{t("notFoundText")}</p>
      <Link href="/" className="btn-primary mt-6">{t("toHome")}</Link>
    </div>
  );
}
