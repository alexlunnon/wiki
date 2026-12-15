import Link from "next/link";
import { FileText, Lock, Plus } from "lucide-react";
import { Header } from "@/components/Header";
import { isAdmin } from "@/lib/auth";
import { listPages } from "@/lib/pages";
import { newPage } from "./actions";

export const dynamic = "force-dynamic";

function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (diff < 60) return "just now";
  if (diff < 3600) return rtf.format(-Math.round(diff / 60), "minute");
  if (diff < 86400) return rtf.format(-Math.round(diff / 3600), "hour");
  if (diff < 86400 * 30) return rtf.format(-Math.round(diff / 86400), "day");
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

export default async function Home() {
  const admin = await isAdmin();
  const all = await listPages();
  const pages = admin ? all : all.filter((p) => !p.locked);

  return (
    <>
      <Header admin={admin} />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-14 sm:px-6">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">Pages</h1>
            <p className="mt-2 text-stone-500">
              {pages.length === 0
                ? "Nothing here yet."
                : `${pages.length} page${pages.length === 1 ? "" : "s"}, most recently edited first.`}
            </p>
          </div>
          {admin ? (
            <form action={newPage}>
              <button className="btn btn-accent" type="submit">
                <Plus className="size-4" /> New page
              </button>
            </form>
          ) : null}
        </div>

        {pages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/60 px-6 py-20 text-center">
            <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
              <FileText className="size-5 text-stone-500" />
            </div>
            <p className="font-medium text-stone-800">Your wiki is empty</p>
            <p className="mt-1 text-sm text-stone-500">
              {admin ? "Create your first page to get started." : "Sign in to create the first page."}
            </p>
          </div>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/p/${p.id}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_12px_32px_-12px_rgb(0_0_0/0.2)]"
                >
                  <div className="relative h-32 overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-violet-50">
                    {p.cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.cover} alt="" className="size-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                    ) : (
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgb(199_210_254/0.6),transparent_60%)]" />
                    )}
                    {p.locked ? (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur">
                        <Lock className="size-3" /> Locked
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start gap-2">
                      {p.icon ? <span className="text-xl leading-tight">{p.icon}</span> : null}
                      <h2 className="font-semibold leading-snug tracking-tight text-stone-900">
                        {p.title || "Untitled"}
                      </h2>
                    </div>
                    {p.excerpt ? (
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-stone-500">{p.excerpt}</p>
                    ) : p.locked ? (
                      <p className="mt-2 text-sm text-stone-400">Password protected</p>
                    ) : null}
                    <p className="mt-auto pt-4 text-xs text-stone-400">Edited {timeAgo(p.updatedAt)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
