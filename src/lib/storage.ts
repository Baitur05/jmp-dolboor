import "server-only";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { del, put } from "@vercel/blob";

/**
 * Абстракция хранилища фото.
 * - local: public/uploads (только разработка — на Vercel файловая система только для чтения);
 * - r2: Cloudflare R2 или любой S3-совместимый бакет;
 * - blob: Vercel Blob (публичное хранилище, токен BLOB_READ_WRITE_TOKEN ставит Vercel).
 */
export interface Storage {
  put(key: string, body: Uint8Array, contentType: string): Promise<{ url: string }>;
  remove(key: string): Promise<void>;
}

class LocalStorage implements Storage {
  private root = path.join(process.cwd(), "public", "uploads");
  async put(key: string, body: Uint8Array) {
    const file = path.join(this.root, key);
    if (!file.startsWith(this.root)) throw new Error("bad key");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
    return { url: `/uploads/${key}` };
  }
  async remove(key: string) {
    const file = path.join(this.root, key);
    if (!file.startsWith(this.root)) return;
    await unlink(file).catch(() => {});
  }
}

class R2Storage implements Storage {
  private client: S3Client;
  constructor(
    private bucket: string,
    private publicUrl: string,
    accountId: string,
    accessKeyId: string,
    secretAccessKey: string,
  ) {
    this.client = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });
  }
  async put(key: string, body: Uint8Array, contentType: string) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
    return { url: `${this.publicUrl.replace(/\/$/, "")}/${key}` };
  }
  async remove(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

class BlobStorage implements Storage {
  constructor(private token: string) {}
  async put(key: string, body: Uint8Array, contentType: string) {
    const res = await put(key, Buffer.from(body), {
      access: "public",
      contentType,
      token: this.token,
      addRandomSuffix: false,
      cacheControlMaxAge: 60 * 60 * 24 * 365,
    });
    return { url: res.url };
  }
  async remove(key: string) {
    await del(key, { token: this.token });
  }
}

let instance: Storage | null = null;

export function storage(): Storage {
  if (instance) return instance;
  const driver = process.env.STORAGE_DRIVER ?? "local";
  if (driver === "r2") {
    const { R2_BUCKET, R2_PUBLIC_URL, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
    if (!R2_BUCKET || !R2_PUBLIC_URL || !R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
      throw new Error("R2 storage is not configured");
    }
    instance = new R2Storage(R2_BUCKET, R2_PUBLIC_URL, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY);
  } else if (driver === "blob") {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) throw new Error("Vercel Blob storage is not configured");
    instance = new BlobStorage(token);
  } else {
    instance = new LocalStorage();
  }
  return instance;
}
