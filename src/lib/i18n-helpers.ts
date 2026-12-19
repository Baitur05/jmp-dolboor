/** Выбор локализованного поля модели: { nameKy, nameRu } → строка. */
export function loc<T extends Record<string, unknown>>(obj: T, field: string, locale: string): string {
  const key = `${field}${locale === "ru" ? "Ru" : "Ky"}`;
  return String(obj[key] ?? "");
}

export function formatDate(iso: string | Date, locale: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "ky-KG", { timeZone: "Asia/Bishkek", ...opts }).format(d);
}

export function formatNumber(n: number, locale: string) {
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "ky-KG").format(n);
}
