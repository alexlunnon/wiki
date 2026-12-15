import Link from "next/link";
import { BookOpen, LogIn, LogOut, Plus } from "lucide-react";
import { logout, newPage } from "@/app/actions";
import type { ReactNode } from "react";

export function Header({
  admin,
  children,
  next,
}: {
  admin: boolean;
  children?: ReactNode;
  next?: string;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-stone-900">
          <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
            <BookOpen className="size-4" />
          </span>
          Wiki
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
        {admin ? (
          <div className="flex items-center gap-1">
            <form action={newPage}>
              <button className="btn btn-ghost" type="submit">
                <Plus className="size-4" /> <span className="hidden sm:inline">New page</span>
              </button>
            </form>
            <form action={logout}>
              <button className="btn btn-ghost" type="submit" title="Sign out">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        ) : (
          <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="btn btn-ghost">
            <LogIn className="size-4" /> Sign in to edit
          </Link>
        )}
      </div>
    </header>
  );
}
