"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { sendContactMessage, type ContactState } from "@/lib/actions/contact";

export function ContactForm() {
  const t = useTranslations("contacts");
  const v = useTranslations("common");
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactMessage, undefined);
  if (state?.ok) return <p role="status" className="rounded-md border border-success/40 bg-success/5 p-4 text-success">{t("sent")}</p>;
  return (
    <form action={action} className="grid gap-4">
      <div>
        <label htmlFor="c-name" className="label">{t("name")}</label>
        <input id="c-name" name="name" className="field" required minLength={2} maxLength={80} autoComplete="name" />
      </div>
      <div>
        <label htmlFor="c-contact" className="label">{t("contact")}</label>
        <input id="c-contact" name="contact" className="field" required minLength={5} maxLength={120} />
      </div>
      <div>
        <label htmlFor="c-message" className="label">{t("message")}</label>
        <textarea id="c-message" name="message" className="field min-h-36" required minLength={10} maxLength={2000} />
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {state?.error && (
        <p role="alert" className="text-danger">{state.error === "rate_limited" ? t("rateLimited") : v("error")}</p>
      )}
      <button type="submit" className="btn-primary" disabled={pending}>{t("send")}</button>
    </form>
  );
}
