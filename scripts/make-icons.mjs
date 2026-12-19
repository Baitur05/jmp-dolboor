// Иконки PWA из фирменного знака. Запуск: node scripts/make-icons.mjs
// sharp приходит вместе с Next.js; результат хранится в public/icons.
import sharp from "sharp";

const INK = "#0d1b2a";
const ACCENT = "#ffc21a";
// Знак в квадрате 40×40, как в components/brand/Logo.tsx
const mark = `<path d="M6 30 L15 16 L20 23 L25 13 L34 30 Z" fill="${ACCENT}"/><circle cx="29" cy="10" r="3" fill="#fff"/>`;

function svg(size, { rounded, pad }) {
  // pad — доля поля вокруг знака (maskable: знак в безопасной зоне 80 %)
  const inner = 40 / (1 - 2 * pad);
  const off = (inner - 40) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-off} ${-off} ${inner} ${inner}">
    <rect x="${-off}" y="${-off}" width="${inner}" height="${inner}" rx="${rounded ? inner * 0.22 : 0}" fill="${INK}"/>${mark}</svg>`);
}

const out = [
  ["icon-192.png", 192, { rounded: true, pad: 0.04 }],
  ["icon-512.png", 512, { rounded: true, pad: 0.04 }],
  ["maskable-512.png", 512, { rounded: false, pad: 0.16 }],
  ["apple-touch-icon.png", 180, { rounded: false, pad: 0.1 }],
];
for (const [name, size, opts] of out) {
  await sharp(svg(size, opts)).png().toFile(`public/icons/${name}`);
  console.log("public/icons/" + name);
}
