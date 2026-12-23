"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  createSubmission,
  updateSubmission,
  type ReportInput,
  type SubmissionError,
} from "@/lib/actions/submissions";

type Uploaded = { key: string; url: string; sha256: string; size: number; token: string };

type Item =
  | { id: string; kind: "existing"; fileId: string; url: string }
  | { id: string; kind: "new"; preview: string; status: "processing" | "uploading" | "done" | "error"; error?: string; data?: Uploaded };

const MAX_PHOTOS = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const TEXT_MAX = 2000;

function isHeic(f: File) {
  return /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);
}

/** HEIC → JPEG, затем сжатие до ~1600 px по длинной стороне. */
async function prepare(file: File): Promise<File> {
  let source: Blob = file;
  if (isHeic(file)) {
    const heic2any = (await import("heic2any")).default;
    const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.85 });
    source = Array.isArray(out) ? out[0] : out;
  }
  const imageCompression = (await import("browser-image-compression")).default;
  const asFile = source instanceof File ? source : new File([source], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" });
  return imageCompression(asFile, {
    maxWidthOrHeight: 1600,
    maxSizeMB: 1.5,
    // В режиме worker библиотека грузит свой код с cdn.jsdelivr.net — сторонний запрос
    // и зависание при плохой связи. Сжимаем на месте: без внешних загрузок (и CSP это запрещает).
    useWebWorker: false,
    fileType: asFile.type === "image/png" ? "image/png" : "image/jpeg",
    initialQuality: 0.82,
  });
}

export function SubmissionForm({
  mode,
  taskId,
  submissionId,
  minPhotos,
  requirePhoto,
  requireVideo,
  initial,
}: {
  mode: "create" | "edit" | "revise";
  taskId?: string;
  submissionId?: string;
  minPhotos: number;
  requirePhoto: boolean;
  requireVideo: boolean;
  initial?: { text: string; videoUrl: string | null; allowPublic: boolean; files: { id: string; url: string }[] };
}) {
  const t = useTranslations("cabinet.form");
  const router = useRouter();
  const ids = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(initial?.text ?? "");
  const [videoUrl, setVideoUrl] = useState(initial?.videoUrl ?? "");
  const [allowPublic, setAllowPublic] = useState(initial?.allowPublic ?? false);
  const [items, setItems] = useState<Item[]>(
    (initial?.files ?? []).map((f) => ({ id: f.id, kind: "existing", fileId: f.id, url: f.url })),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const update = (id: string, patch: Partial<Extract<Item, { kind: "new" }>>) =>
    setItems((prev) => prev.map((it) => (it.id === id && it.kind === "new" ? { ...it, ...patch } : it)));

  async function handleFiles(list: FileList | null) {
    if (!list) return;
    setError(null);
    const room = MAX_PHOTOS - items.length;
    const files = Array.from(list).slice(0, Math.max(0, room));
    for (const file of files) {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      if (file.size > MAX_BYTES) {
        setError(t("errors.fileSize"));
        continue;
      }
      if (!/^image\//.test(file.type) && !isHeic(file)) {
        setError(t("errors.fileType"));
        continue;
      }
      setItems((prev) => [...prev, { id, kind: "new", preview: "", status: "processing" }]);
      try {
        const ready = await prepare(file);
        update(id, { preview: URL.createObjectURL(ready), status: "uploading" });
        const body = new FormData();
        body.append("file", ready, ready.name || "photo.jpg");
        const res = await fetch("/api/upload", { method: "POST", body });
        if (!res.ok) {
          const code = res.status === 415 ? "fileType" : res.status === 413 ? "fileSize" : res.status === 429 ? "dailyLimit" : "upload";
          update(id, { status: "error", error: t(`errors.${code}`) });
          continue;
        }
        update(id, { status: "done", data: (await res.json()) as Uploaded });
      } catch {
        update(id, { status: "error", error: t("errors.upload") });
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  function remove(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  const busy = items.some((it) => it.kind === "new" && (it.status === "processing" || it.status === "uploading"));
  const doneCount = items.filter((it) => it.kind === "existing" || it.status === "done").length;
  const newTotal = items.filter((it) => it.kind === "new").length;
  const newDone = items.filter((it) => it.kind === "new" && it.status === "done").length;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload: ReportInput = {
      text,
      videoUrl: videoUrl || null,
      allowPublic,
      files: items.flatMap((it) => (it.kind === "new" && it.status === "done" && it.data ? [it.data] : [])),
      keepFileIds: items.flatMap((it) => (it.kind === "existing" ? [it.fileId] : [])),
    };
    startTransition(async () => {
      const res =
        mode === "create" ? await createSubmission(taskId!, payload) : await updateSubmission(submissionId!, payload);
      if (res.ok) router.push(`/cabinet/reports/${res.id}?sent=1`);
      else setError(t(`errors.${res.error as SubmissionError}`));
    });
  }

  const title = mode === "create" ? t("title") : mode === "edit" ? t("editTitle") : t("reviseTitle");
  const submitLabel = mode === "create" ? t("submit") : mode === "revise" ? t("resubmit") : t("save");

  return (
    <form onSubmit={submit} className="panel grid gap-6 p-5 shadow-[0_20px_60px_-30px_rgba(13,27,42,0.35)] sm:p-8" noValidate>
      <h2 className="display text-3xl sm:text-4xl">{title}</h2>

      <div>
        <label htmlFor={`${ids}-text`} className="label">{t("text")}</label>
        <p id={`${ids}-text-hint`} className="mb-2 text-sm text-muted">{t("textHint")}</p>
        <textarea
          id={`${ids}-text`}
          aria-describedby={`${ids}-text-hint ${ids}-count`}
          className="field min-h-40"
          maxLength={TEXT_MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <p id={`${ids}-count`} className={`mt-1 text-right text-sm tnum ${text.length > TEXT_MAX - 100 ? "text-warning" : "text-muted"}`}>
          {t("chars", { count: text.length })}
        </p>
      </div>

      <fieldset>
        <legend className="label">{t("photos")}</legend>
        <p className="mb-3 text-sm text-muted">{t("photosHint", { min: requirePhoto ? minPhotos : 0 })}</p>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {items.map((it) => (
            <li key={it.id} className="relative aspect-square overflow-hidden rounded-2xl bg-paper">
              {/* Предпросмотр локального blob — next/image здесь не нужен */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {(it.kind === "existing" ? it.url : it.preview) && <img src={it.kind === "existing" ? it.url : it.preview} alt="" className="h-full w-full object-cover" />}
              {it.kind === "new" && it.status !== "done" && (
                <span className={`absolute inset-x-0 bottom-0 p-1.5 text-center text-xs font-semibold ${it.status === "error" ? "bg-danger text-white" : "bg-night/80 text-white backdrop-blur"}`}>
                  {it.status === "error" ? it.error : t("processing")}
                </span>
              )}
              <button
                type="button"
                onClick={() => remove(it.id)}
                className="absolute right-1.5 top-1.5 inline-flex h-11 w-11 items-center justify-center rounded-full bg-night/80 text-lg font-bold text-white backdrop-blur hover:bg-danger"
                aria-label={t("removePhoto")}
              >
                ×
              </button>
            </li>
          ))}
          {items.length < MAX_PHOTOS && (
            <li className="aspect-square">
              <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-ink/20 bg-paper text-center text-sm font-semibold text-blue transition-colors hover:border-blue hover:bg-blue/5">
                <span aria-hidden="true" className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-blue text-2xl leading-none text-white">+</span>
                {t("addPhotos")}
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                  multiple
                  className="sr-only"
                  onChange={(e) => handleFiles(e.target.files)}
                />
              </label>
            </li>
          )}
        </ul>
        {newTotal > 0 && busy && (
          <p className="mt-2 text-sm text-muted" role="status">{t("uploading", { done: newDone, total: newTotal })}</p>
        )}
      </fieldset>

      <div>
        <label htmlFor={`${ids}-video`} className="label">
          {t("video")}
          {requireVideo ? " *" : ""}
        </label>
        <input
          id={`${ids}-video`}
          type="url"
          inputMode="url"
          className="field"
          placeholder="https://"
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
          maxLength={500}
        />
        <p className="mt-1 text-sm text-muted">{t("videoHint")}</p>
      </div>

      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl bg-paper p-4">
        <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--jmp-forest)]" checked={allowPublic} onChange={(e) => setAllowPublic(e.target.checked)} />
        <span>
          <span className="block font-semibold">{t("allowPublic")}</span>
          <span className="block text-sm text-muted">{t("allowPublicHint")}</span>
        </span>
      </label>

      {error && <p role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-danger">{error}</p>}

      <button type="submit" className="btn-accent min-h-14 text-lg" disabled={pending || busy || (requirePhoto && doneCount < minPhotos)}>
        {submitLabel}
      </button>
    </form>
  );
}
