/**
 * IP клиента для ограничения попыток входа и формы контактов.
 *
 * Заголовки X-Real-IP и X-Forwarded-For может прислать сам клиент, поэтому верить им можно,
 * только если их ставит прокси. За это отвечает тот, кто принимает запрос:
 * - Vercel перезаписывает оба заголовка сам;
 * - на своём сервере server.mjs удаляет их, если не задан TRUST_PROXY=1, — тогда Next.js
 *   подставляет в X-Forwarded-For настоящий адрес соединения.
 *
 * Порядок: X-Real-IP → последнее значение X-Forwarded-For (его добавил ближайший прокси) → "local".
 */
export function clientIp(headers: Headers): string {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return normalize(real);
  const chain = headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return normalize(chain?.at(-1) || "local");
}

/** ::ffff:10.0.0.1 и 10.0.0.1 — один и тот же адрес. */
const normalize = (ip: string) => ip.replace(/^::ffff:(?=\d+\.)/i, "");
