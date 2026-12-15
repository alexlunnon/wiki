import "server-only";
import { customAlphabet } from "nanoid";
import type { JSONContent } from "@tiptap/core";
import { hasPageAccess, isAdmin } from "./auth";
import { formatDateChip } from "@/editor/extensions/date";
import {
  deleteKeys,
  deletePrefix,
  listKeys,
  readText,
  writeFile,
} from "./storage";

export type PageWidth = "normal" | "wide" | "full";

export type Page = {
  id: string;
  title: string;
  icon: string;
  cover: string | null;
  width: PageWidth;
  content: JSONContent;
  passwordHash: string | null;
  passwordVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type PageSummary = Pick<
  Page,
  "id" | "title" | "icon" | "cover" | "createdAt" | "updatedAt"
> & { locked: boolean; excerpt: string };

const newId = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 10);

export function isValidId(id: string) {
  return /^[0-9a-z]{6,32}$/.test(id);
}

const key = (id: string) => `pages/${id}.json`;

export const EMPTY_DOC: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

export async function getPage(id: string): Promise<Page | null> {
  if (!isValidId(id)) return null;
  const raw = await readText(key(id));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Page;
  } catch {
    return null;
  }
}

export async function savePage(page: Page) {
  await writeFile(key(page.id), JSON.stringify(page), "application/json");
}

export async function createPage(partial: Partial<Page> = {}): Promise<Page> {
  const now = new Date().toISOString();
  const page: Page = {
    id: newId(),
    title: "",
    icon: "",
    cover: null,
    width: "normal",
    content: EMPTY_DOC,
    passwordHash: null,
    passwordVersion: 0,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
  await savePage(page);
  return page;
}

export async function deletePage(id: string) {
  if (!isValidId(id)) return;
  await deleteKeys([key(id)]);
  await deletePrefix(`files/${id}/`);
}

function textOf(node: JSONContent | undefined, limit = 220): string {
  let out = "";
  const walk = (n?: JSONContent) => {
    if (!n || out.length > limit) return;
    if (n.type === "text" && n.text) out += n.text;
    if (n.type === "dateChip") out += formatDateChip(n.attrs?.value ?? "", n.attrs?.tz ?? "UTC");
    if (n.content) {
      for (const c of n.content) walk(c);
      out += " ";
    }
  };
  walk(node);
  return out.replace(/\s+/g, " ").trim().slice(0, limit);
}

export async function listPages(): Promise<PageSummary[]> {
  const keys = (await listKeys("pages/")).filter((k) => k.endsWith(".json"));
  const pages = await Promise.all(
    keys.map((k) => getPage(k.replace(/^pages\//, "").replace(/\.json$/, ""))),
  );
  return pages
    .filter((p): p is Page => p !== null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((p) => ({
      id: p.id,
      title: p.title,
      icon: p.icon,
      cover: p.passwordHash ? null : p.cover,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      locked: Boolean(p.passwordHash),
      excerpt: p.passwordHash ? "" : textOf(p.content),
    }));
}

/** Whether the current visitor may read this page. */
export async function canView(page: Page) {
  if (!page.passwordHash) return true;
  if (await isAdmin()) return true;
  return hasPageAccess(page.id, page.passwordVersion);
}

export type SavePayload = {
  title: string;
  icon: string;
  cover: string | null;
  width: PageWidth;
  /** The Tiptap document as a JSON string (ProseMirror attrs don't survive structured cloning). */
  content: string;
};

/** Validate an editor save and write it. Throws on bad input or a missing page. */
export async function applyPageSave(id: string, data: SavePayload) {
  const page = await getPage(id);
  if (!page) throw new Error("Page not found");
  let content: JSONContent;
  try {
    content = JSON.parse(data.content);
  } catch {
    throw new Error("Invalid content");
  }
  if (content?.type !== "doc") throw new Error("Invalid content");
  const updated: Page = {
    ...page,
    title: String(data.title ?? "").slice(0, 300),
    icon: String(data.icon ?? "").slice(0, 16),
    cover: data.cover && data.cover.startsWith(`/api/files/${id}/`) ? data.cover : null,
    width: (["normal", "wide", "full"] as const).includes(data.width) ? data.width : "normal",
    content,
    updatedAt: new Date().toISOString(),
  };
  await savePage(updated);
  return { updatedAt: updated.updatedAt };
}
