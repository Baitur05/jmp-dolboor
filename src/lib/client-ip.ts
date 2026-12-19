/**
 * IP клиента для ограничения попыток входа и формы контактов.
 *
 * Первое значение X-Forwarded-For задаёт сам клиент — по нему лимит можно обойти,
 * подставляя каждый раз новый «IP». Поэтому берём:
 * 1) X-Real-IP — Vercel и типичный nginx ставят его сами из адреса соединения;
 * 2) иначе последнее значение X-Forwarded-For — его добавил ближайший прокси;
 * 3) иначе "local" (запуск без прокси).
 */
export function clientIp(headers: Headers): string {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const chain = headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return chain?.at(-1) || "local";
}
