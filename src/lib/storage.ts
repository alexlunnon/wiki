import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { del, get, list, put } from "@vercel/blob";

/**
 * Tiny storage layer. On Vercel it uses a *private* Vercel Blob store, so
 * nothing is reachable without going through this app's auth checks.
 * Locally (no Blob credentials) it falls back to files under ./.data.
 */

const useBlob = Boolean(
  process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID,
);

const LOCAL_ROOT = path.join(process.cwd(), ".data");

function localPath(key: string) {
  const resolved = path.join(LOCAL_ROOT, key);
  if (!resolved.startsWith(LOCAL_ROOT + path.sep)) {
    throw new Error("Invalid storage key");
  }
  return resolved;
}

export type StoredFile = {
  body: ReadableStream<Uint8Array> | Buffer;
  contentType: string;
  size?: number | null;
};

export async function readText(key: string): Promise<string | null> {
  if (useBlob) {
    const res = await get(key, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200 || !res.stream) return null;
    return await new Response(res.stream).text();
  }
  try {
    return await fs.readFile(localPath(key), "utf8");
  } catch {
    return null;
  }
}

export async function writeFile(
  key: string,
  body: string | Buffer | Blob | ArrayBuffer,
  contentType: string,
) {
  if (useBlob) {
    await put(key, body, {
      access: "private",
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    });
    return;
  }
  const p = localPath(key);
  await fs.mkdir(path.dirname(p), { recursive: true });
  let data: string | Buffer;
  if (typeof body === "string" || Buffer.isBuffer(body)) data = body;
  else if (body instanceof ArrayBuffer) data = Buffer.from(body);
  else data = Buffer.from(await body.arrayBuffer());
  await fs.writeFile(p, data);
  await fs.writeFile(p + ".type", contentType);
}

export async function readFile(key: string): Promise<StoredFile | null> {
  if (useBlob) {
    const res = await get(key, { access: "private" });
    if (!res || res.statusCode !== 200 || !res.stream) return null;
    return {
      body: res.stream,
      contentType: res.blob.contentType ?? "application/octet-stream",
      size: res.blob.size,
    };
  }
  try {
    const p = localPath(key);
    const body = await fs.readFile(p);
    const contentType = await fs
      .readFile(p + ".type", "utf8")
      .catch(() => "application/octet-stream");
    return { body, contentType, size: body.length };
  } catch {
    return null;
  }
}

export async function listKeys(prefix: string): Promise<string[]> {
  if (useBlob) {
    const keys: string[] = [];
    let cursor: string | undefined;
    do {
      const res = await list({ prefix, cursor, limit: 1000 });
      keys.push(...res.blobs.map((b) => b.pathname));
      cursor = res.hasMore ? res.cursor : undefined;
    } while (cursor);
    return keys;
  }
  const dir = localPath(prefix.replace(/\/$/, "") + "/.keep");
  const base = path.dirname(dir);
  try {
    const names = await fs.readdir(base);
    return names
      .filter((n) => !n.endsWith(".type"))
      .map((n) => prefix.replace(/\/?$/, "/") + n);
  } catch {
    return [];
  }
}

export async function deleteKeys(keys: string[]) {
  if (keys.length === 0) return;
  if (useBlob) {
    await del(keys);
    return;
  }
  await Promise.all(
    keys.flatMap((k) => [
      fs.rm(localPath(k), { force: true, recursive: true }),
      fs.rm(localPath(k) + ".type", { force: true }),
    ]),
  );
}

export async function deletePrefix(prefix: string) {
  if (useBlob) {
    const keys: string[] = [];
    let cursor: string | undefined;
    do {
      const res = await list({ prefix, cursor, limit: 1000 });
      keys.push(...res.blobs.map((b) => b.url));
      cursor = res.hasMore ? res.cursor : undefined;
    } while (cursor);
    if (keys.length) await del(keys);
    return;
  }
  await fs.rm(localPath(prefix.replace(/\/$/, "")), {
    force: true,
    recursive: true,
  });
}

export const storageMode = useBlob ? "vercel-blob" : "local";
