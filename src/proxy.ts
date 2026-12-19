import createIntlMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { canAccessPath, type Role } from "@/lib/permissions";
import { routing } from "@/i18n/routing";

const intl = createIntlMiddleware(routing);

function stripLocale(pathname: string) {
  for (const l of routing.locales) {
    if (pathname === `/${l}`) return { locale: l, path: "/" };
    if (pathname.startsWith(`/${l}/`)) return { locale: l, path: pathname.slice(l.length + 1) };
  }
  return { locale: null, path: pathname };
}

/**
 * Первый рубеж: роль из JWT. Второй рубеж — проверка в каждом обработчике
 * и server action (getActor/requireRole загружают пользователя из БД).
 */
export default auth((req) => {
  const { locale, path } = stripLocale(req.nextUrl.pathname);
  const role = req.auth?.user?.role as Role | undefined;

  if (!canAccessPath(role, path)) {
    const prefix = locale && locale !== routing.defaultLocale ? `/${locale}` : "";
    const url = new URL(`${prefix}/login`, req.nextUrl.origin);
    if (role) url.searchParams.set("error", "forbidden");
    else url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return intl(req);
});

export const config = {
  matcher: ["/((?!api|_next|_vercel|uploads|brand|icons|sw.js|manifest.webmanifest|.*\\..*).*)"],
};
