// Иконки PWA из фирменного знака public/icons/logo-icon.svg. Запуск: node scripts/make-icons.mjs
// sharp приходит вместе с Next.js; результат хранится в public/icons.
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const PAPER = "#f3f1ea";
const source = readFileSync("public/icons/logo-icon.svg", "utf8");
const mark = source.slice(source.indexOf("<g "), source.lastIndexOf("</svg>"));
// Видимый центр знака в координатах исходника (втулка смещена относительно него)
const CX = 231;
const CY = 247;

function svg(size, { rounded, view }) {
  // view — сторона видимой области: чем больше, тем шире поля (maskable: знак внутри круга 80 %)
  const x = CX - view / 2;
  const y = CY - view / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${x} ${y} ${view} ${view}">
    <rect x="${x}" y="${y}" width="${view}" height="${view}" rx="${rounded ? view * 0.22 : 0}" fill="${PAPER}"/>${mark}</svg>`);
}

const out = [
  ["icon-192.png", 192, { rounded: true, view: 510 }],
  ["icon-512.png", 512, { rounded: true, view: 510 }],
  ["maskable-512.png", 512, { rounded: false, view: 640 }],
  ["apple-touch-icon.png", 180, { rounded: false, view: 560 }],
];
for (const [name, size, opts] of out) {
  await sharp(svg(size, opts)).png().toFile(`public/icons/${name}`);
  console.log("public/icons/" + name);
}

// Иконка вкладки: знак без фона и почти без полей — в браузере она всего 16–32 px
const side = 440;
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CX - side / 2} ${CY - side / 2} ${side} ${side}">${mark}</svg>\n`;
writeFileSync("public/icons/favicon.svg", favicon);
await sharp(Buffer.from(favicon.replace("<svg ", '<svg width="96" height="96" '))).png().toFile("public/icons/favicon.png");
console.log("public/icons/favicon.svg, favicon.png");
