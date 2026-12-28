import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const r2Host = process.env.R2_PUBLIC_URL ? new URL(process.env.R2_PUBLIC_URL).hostname : null;

// Фото в Vercel Blob отдаются с поддомена *.public.blob.vercel-storage.com
const blobHost = "*.public.blob.vercel-storage.com";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Страницы грузят скрипты, стили, шрифты и данные только со своего домена.
 * 'unsafe-inline' для скриптов нужен встроенным скриптам гидратации Next.js;
 * внешние скрипты, <base>, отправка форм на чужие адреса и встраивание в iframe запрещены.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://${blobHost}${r2Host ? ` https://${r2Host}` : ""}`,
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  // Используем классическую модель кеширования (unstable_cache + revalidateTag):
  // next-intl и Auth.js с ней проще и предсказуемее.
  cacheComponents: false,
  // e2e-сборка идёт в отдельную папку, чтобы не смешивать кеш с тестовой базой и рабочей
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  serverExternalPackages: ["pdfkit", "exceljs"],
  // Шрифт с кириллицей для PDF-экспорта
  outputFileTracingIncludes: { "/api/admin/export": ["./assets/fonts/**"] },
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: blobHost }, ...(r2Host ? [{ protocol: "https" as const, hostname: r2Host }] : [])],
    localPatterns: [{ pathname: "/uploads/**" }, { pathname: "/brand/**" }, { pathname: "/demo/**" }],
  },
  // Рейтинг теперь на главной; старые ссылки и ярлыки приложения ведут к нему
  async redirects() {
    return [
      { source: "/rating", destination: "/#rating", permanent: false },
      { source: "/:locale(ky|ru)/rating", destination: "/:locale#rating", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Service worker всегда свежий; работает только со своим источником
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
