/*
 * Service worker ЖМП долбоору.
 *
 * - Статика Next (/_next/static, хеш в имени), иконки — из кеша.
 * - Фото отчётов (/uploads, /_next/image) — из кеша с обновлением в фоне, не больше 80 штук.
 * - Публичные страницы — сначала сеть, без сети — последняя сохранённая копия
 *   (в них нет личных данных: кнопка входа читает сессию на клиенте).
 * - Кабинет, админка, вход, API и действия — только сеть, ничего личного не кешируется.
 * - Без сети и без копии — офлайн-страница на языке запроса.
 */
const VERSION = "v4";
const STATIC = `jmp-static-${VERSION}`;
const PAGES = `jmp-pages-${VERSION}`;
const MEDIA = `jmp-media-${VERSION}`;
const KEEP = [STATIC, PAGES, MEDIA];
const OFFLINE = { ky: "/offline", ru: "/ru/offline" };
const MEDIA_LIMIT = 80;
const PAGES_LIMIT = 40;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll([OFFLINE.ky, OFFLINE.ru, "/icons/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("jmp-") && !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const PRIVATE = /^\/(ru\/)?(cabinet|admin|login)(\/|$)/;

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(req));
    return;
  }
  if (url.pathname.startsWith("/uploads/") || url.pathname.startsWith("/_next/image")) {
    event.respondWith(staleWhileRevalidate(req));
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith(PRIVATE.test(url.pathname) ? networkOnly(req, url) : networkFirst(req, url));
  }
  // Прочее (RSC-запросы переходов, префетч) — браузер сам идёт в сеть
});

function offlineFor(url) {
  return caches.match(url.pathname === "/ru" || url.pathname.startsWith("/ru/") ? OFFLINE.ru : OFFLINE.ky);
}

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(STATIC)).put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(MEDIA);
  const hit = await cache.match(req);
  const fresh = fetch(req)
    .then(async (res) => {
      if (res.ok) {
        await cache.put(req, res.clone());
        await trim(cache, MEDIA_LIMIT);
      }
      return res;
    })
    .catch(() => hit || Response.error());
  return hit || fresh;
}

async function networkFirst(req, url) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(req);
    // Сохраняем только обычные успешные страницы (не редиректы на вход)
    if (res.ok && !res.redirected && res.type === "basic") {
      await cache.put(req, res.clone());
      await trim(cache, PAGES_LIMIT);
    }
    return res;
  } catch {
    return (await cache.match(req)) || (await offlineFor(url)) || Response.error();
  }
}

async function networkOnly(req, url) {
  try {
    return await fetch(req);
  } catch {
    return (await offlineFor(url)) || Response.error();
  }
}

async function trim(cache, limit) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - limit; i++) await cache.delete(keys[i]);
}
