import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { Header } from "@/components/Header";
import { PageShell } from "@/components/PageShell";
import { PasswordForm } from "@/components/PasswordForm";
import { RenderedContent, buildToc } from "@/components/RenderedContent";
import { Toc } from "@/components/Toc";
import { isAdmin } from "@/lib/auth";
import { canView, getPage } from "@/lib/pages";
import { unlockPage } from "@/app/actions";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const page = await getPage(id);
  if (!page) return { title: "Not found" };
  if (page.passwordHash) return { title: "Locked page", robots: { index: false } };
  return { title: page.title || "Untitled" };
}

function countWords(node: { text?: string; content?: unknown[] }): number {
  let n = node.text ? node.text.split(/\s+/).filter(Boolean).length : 0;
  for (const c of (node.content ?? []) as { text?: string; content?: unknown[] }[]) n += countWords(c);
  return n;
}

export default async function PageRoute({ params, searchParams }: Props) {
  const { id } = await params;
  const { edit } = await searchParams;
  const page = await getPage(id);
  if (!page) notFound();

  const admin = await isAdmin();

  if (!(await canView(page))) {
    return (
      <>
        <Header admin={false} next={`/p/${id}`} />
        <main className="grid min-h-[calc(100dvh-3.5rem)] place-items-center bg-gradient-to-b from-stone-50 to-white px-4">
          <div className="w-full max-w-sm">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
                <Lock className="size-5 text-stone-600" />
              </div>
              <h1 className="text-xl font-semibold tracking-tight">This page is protected</h1>
              <p className="mt-1 text-sm text-stone-500">Enter the password to read it.</p>
            </div>
            <div className="menu-surface p-5">
              <PasswordForm action={unlockPage} hidden={{ id }} submitLabel="Unlock" />
            </div>
          </div>
        </main>
      </>
    );
  }

  const words = countWords(page.content);

  return (
    <>
      <PageShell
        admin={admin}
        startEditing={edit === "1"}
        page={{
          id: page.id,
          title: page.title,
          icon: page.icon,
          cover: page.cover,
          width: page.width,
          updatedAt: page.updatedAt,
          locked: Boolean(page.passwordHash),
          readingMinutes: Math.max(1, Math.round(words / 220)),
          content: admin ? page.content : null,
        }}
      >
        <RenderedContent doc={page.content} />
      </PageShell>
      {page.width === "normal" ? <Toc items={buildToc(page.content)} /> : null}
    </>
  );
}
