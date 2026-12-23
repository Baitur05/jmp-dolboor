/**
 * Продакшн-сервер для своего хостинга и Docker (`npm start`). На Vercel не используется.
 *
 * Отличие от `next start` одно: заголовки с IP клиента (X-Real-IP, X-Forwarded-For) принимаются
 * только при TRUST_PROXY=1. Иначе любой посетитель мог бы назваться другим IP и обойти лимит входа.
 * Без них Next.js сам берёт адрес из соединения.
 *
 * TRUST_PROXY=1 ставьте, только если сайт доступен лишь через свой прокси (nginx),
 * а прокси задаёт X-Real-IP: `proxy_set_header X-Real-IP $remote_addr;`
 */
import { createServer } from "node:http";

process.env.NODE_ENV ??= "production"; // до загрузки Next.js
const { default: next } = await import("next");

const port = Number(process.env.PORT) || 3000;

const app = next({ dev: false, port });
const handle = app.getRequestHandler();
await app.prepare(); // здесь же Next.js читает .env
const trustProxy = process.env.TRUST_PROXY === "1";

const server = createServer((req, res) => {
  if (!trustProxy) {
    delete req.headers["x-real-ip"];
    delete req.headers["x-forwarded-for"];
  }
  handle(req, res).catch((err) => {
    console.error(err);
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  });
});

server.listen(port, () => console.log(`> http://localhost:${port} (TRUST_PROXY=${trustProxy ? 1 : 0})`));

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 10_000).unref();
  });
}
