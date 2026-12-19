"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/**
 * «Установить приложение»: в Chrome/Android — системный диалог;
 * на iPhone такого события нет, поэтому показываем подсказку «Поделиться → На экран Домой».
 */
export function InstallButton() {
  const t = useTranslations("pwa");
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    if (standalone) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as PromptEvent);
    };
    const onInstalled = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // Подписка на внешнее состояние браузера — после монтирования
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const id = window.setTimeout(() => setIos(isIos), 0);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (prompt) {
    return (
      <button
        type="button"
        className="btn-accent"
        onClick={async () => {
          await prompt.prompt();
          await prompt.userChoice;
          setPrompt(null);
        }}
      >
        {t("install")}
      </button>
    );
  }
  if (!ios) return null;
  return (
    <div>
      <button type="button" className="btn-ghost border-white/30 text-white" aria-expanded={hint} onClick={() => setHint((v) => !v)}>
        {t("install")}
      </button>
      {hint && <p className="mt-3 max-w-xs text-white/80">{t("iosHint")}</p>}
    </div>
  );
}
