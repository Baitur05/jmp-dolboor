import type { MetadataRoute } from "next";
import ky from "../../messages/ky.json";

/** Манифест PWA. Язык по умолчанию — кыргызский; русская версия открывается переключателем. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: ky.meta.title,
    short_name: "ЖМП",
    description: ky.meta.description,
    lang: "ky",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f3f1ea",
    theme_color: "#10263a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: ky.nav.rating, url: "/#rating", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: ky.nav.cabinet, url: "/cabinet", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
