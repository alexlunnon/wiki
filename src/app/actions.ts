"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { JSONContent } from "@tiptap/core";
import {
  adminPassword,
  checkAdminPassword,
  endAdminSession,
  grantPageAccess,
  hashPassword,
  isAdmin,
  startAdminSession,
  verifyPassword,
} from "@/lib/auth";
import {
  applyPageSave,
  type SavePayload,
  createPage,
  deletePage,
  getPage,
  savePage,
  type PageWidth,
} from "@/lib/pages";

export type FormState = { error?: string } | undefined;

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "/";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/";
}

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("You need to sign in to edit.");
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  if (!adminPassword()) {
    return { error: "ADMIN_PASSWORD isn't set on the server yet." };
  }
  const password = String(form.get("password") ?? "");
  if (!(await checkAdminPassword(password))) {
    await new Promise((r) => setTimeout(r, 400));
    return { error: "That password isn't right." };
  }
  await startAdminSession();
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  await endAdminSession();
  redirect("/");
}

export async function unlockPage(_prev: FormState, form: FormData): Promise<FormState> {
  const id = String(form.get("id") ?? "");
  const page = await getPage(id);
  if (!page) return { error: "Page not found." };
  if (!page.passwordHash) redirect(`/p/${id}`);
  const password = String(form.get("password") ?? "");
  if (!(await verifyPassword(password, page.passwordHash))) {
    await new Promise((r) => setTimeout(r, 400));
    return { error: "That password isn't right." };
  }
  await grantPageAccess(page.id, page.passwordVersion);
  redirect(`/p/${id}`);
}

export async function newPage() {
  await requireAdmin();
  const page = await createPage();
  redirect(`/p/${page.id}?edit=1`);
}

export type { SavePayload } from "@/lib/pages";

/** Kept for pages opened before saving moved to PUT /api/pages/[id]. */
export async function savePageAction(id: string, data: SavePayload) {
  await requireAdmin();
  const result = await applyPageSave(id, data);
  revalidatePath(`/p/${id}`);
  revalidatePath("/");
  return result;
}

export async function setPagePassword(id: string, password: string | null) {
  await requireAdmin();
  const page = await getPage(id);
  if (!page) throw new Error("Page not found");
  const pw = password?.trim() ? password : null;
  page.passwordHash = pw ? await hashPassword(pw) : null;
  // Bumping the version signs out everyone who unlocked the old password.
  page.passwordVersion = (page.passwordVersion ?? 0) + 1;
  page.updatedAt = new Date().toISOString();
  await savePage(page);
  revalidatePath(`/p/${id}`);
  revalidatePath("/");
  return { locked: Boolean(pw) };
}

export async function deletePageAction(id: string) {
  await requireAdmin();
  await deletePage(id);
  revalidatePath("/");
  redirect("/");
}
