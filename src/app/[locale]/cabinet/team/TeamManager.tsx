"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { addMember, removeMember, resetMemberPassword, updateTeamProfile, type TeamResult } from "@/lib/actions/team";

type Member = { id: string; name: string; login: string; grade: number | null; isCaptain: boolean };
type Logo = { key: string; url: string; sha256: string; size: number; token: string };

export function TeamManager({
  teamId,
  motto,
  membersCanSubmit,
  members,
}: {
  teamId: string;
  motto: string;
  membersCanSubmit: boolean;
  members: Member[];
}) {
  const t = useTranslations("cabinet.team");
  const c = useTranslations("common");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [creds, setCreds] = useState<{ login: string; password: string; name: string } | null>(null);
  const [logo, setLogo] = useState<Logo | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);

  const handle = (r: TeamResult) => {
    if (!r.ok) {
      setMessage(c("error"));
      return;
    }
    setMessage(c("saved"));
    if (r.credentials) setCreds(r.credentials);
    router.refresh();
  };

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    setLogoUploading(true);
    try {
      const imageCompression = (await import("browser-image-compression")).default;
      const small = await imageCompression(file, { maxWidthOrHeight: 512, maxSizeMB: 0.5, useWebWorker: false });
      const body = new FormData();
      body.append("file", small, small.name || "logo.png");
      const res = await fetch("/api/upload?kind=logo", { method: "POST", body });
      if (res.ok) setLogo(await res.json());
      else setMessage(c("error"));
    } finally {
      setLogoUploading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        className="panel grid content-start gap-5 p-5 sm:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          start(async () =>
            handle(
              await updateTeamProfile({
                teamId,
                motto: String(fd.get("motto") ?? ""),
                membersCanSubmit: fd.get("membersCanSubmit") === "on",
                logo,
              }),
            ),
          );
        }}
      >
        <h2 className="display text-3xl">{t("profile")}</h2>
        <div>
          <label htmlFor="motto" className="label">{t("motto")}</label>
          <input id="motto" name="motto" defaultValue={motto} maxLength={120} className="field" />
        </div>
        <div>
          <label htmlFor="logo" className="label">{t("logo")}</label>
          <input id="logo" type="file" accept="image/png,image/jpeg,image/webp" className="field" onChange={(e) => uploadLogo(e.target.files?.[0])} />
          <p className="mt-1 text-sm text-muted">{logoUploading ? c("loading") : t("logoHint")}</p>
        </div>
        <label className="flex min-h-11 items-start gap-3 rounded-2xl bg-paper p-4">
          <input type="checkbox" name="membersCanSubmit" defaultChecked={membersCanSubmit} className="mt-1 h-5 w-5" />
          <span>
            <span className="block font-semibold">{t("membersCanSubmit")}</span>
            <span className="block text-sm text-muted">{t("membersCanSubmitHint")}</span>
          </span>
        </label>
        <button type="submit" className="btn-primary" disabled={pending || logoUploading}>{c("save")}</button>
      </form>

      <section className="panel grid content-start gap-4 p-5 sm:p-8">
        <h2 className="display text-3xl">{t("members")}</h2>
        <p className="text-sm text-muted">{t("privacy")}</p>
        <ul className="divide-y divide-ink/5">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span>
                <span className="font-semibold">{m.name}</span>
                <span className="block text-sm text-muted">
                  {m.login}
                  {m.grade ? ` · ${m.grade}` : ""}
                </span>
              </span>
              {!m.isCaptain && (
                <span className="flex gap-2">
                  <button type="button" className="btn-ghost text-sm" disabled={pending} onClick={() => start(async () => handle(await resetMemberPassword({ teamId, userId: m.id })))}>
                    {t("resetPassword")}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost text-sm text-danger"
                    disabled={pending}
                    onClick={() => confirm(t("removeConfirm", { name: m.name })) && start(async () => handle(await removeMember({ teamId, userId: m.id })))}
                  >
                    {t("remove")}
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
        <form
          className="grid gap-3 rounded-2xl bg-paper p-4 sm:grid-cols-[1fr_6rem_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            const grade = Number(fd.get("grade"));
            start(async () => {
              const r = await addMember({ teamId, name: String(fd.get("name") ?? ""), grade: grade || null });
              handle(r);
              if (r.ok) form.reset();
            });
          }}
        >
          <div>
            <label htmlFor="m-name" className="label">{t("memberName")}</label>
            <input id="m-name" name="name" required minLength={3} maxLength={80} className="field" />
          </div>
          <div>
            <label htmlFor="m-grade" className="label">{t("grade")}</label>
            <input id="m-grade" name="grade" type="number" min={1} max={11} className="field" />
          </div>
          <button type="submit" className="btn-primary" disabled={pending}>{t("add")}</button>
        </form>
        {creds && (
          <div role="status" className="rise rounded-2xl bg-accent p-5 text-accent-ink">
            <p className="text-sm">{t("credentials")}</p>
            <p className="mt-2 font-semibold">{creds.name}</p>
            <p className="tnum mt-2 inline-block rounded-xl bg-night px-4 py-2 font-mono text-lg text-white select-all">{creds.login} / {creds.password}</p>
          </div>
        )}
      </section>
      {message && <p role="status" className="text-muted lg:col-span-2">{message}</p>}
    </div>
  );
}
