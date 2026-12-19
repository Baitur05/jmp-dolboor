import "server-only";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

/** redirect с сохранением текущего языка. */
export async function localizedRedirect(href: string): Promise<never> {
  const locale = await getLocale();
  return redirect({ href, locale });
}
