"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import {
  Check,
  ChevronRight,
  ImagePlus,
  Loader2,
  Lock,
  LockOpen,
  MoreHorizontal,
  Pencil,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { Header } from "./Header";
import { Popover } from "./Popover";
import { PasswordDialog } from "./PasswordDialog";
import { WikiEditor } from "@/editor/WikiEditor";
import { deletePageAction, savePageAction } from "@/app/actions";
import { pickFile, uploadImage } from "@/editor/upload";
import type { PageWidth } from "@/lib/pages";

export type ShellPage = {
  id: string;
  title: string;
  icon: string;
  cover: string | null;
  width: PageWidth;
  updatedAt: string;
  locked: boolean;
  readingMinutes: number;
  content: JSONContent | null; // only sent to signed-in editors
};

const EMOJIS = "📘 📗 📕 📙 📝 📌 📎 🗂️ 📊 📈 🧭 🧪 🛠️ ⚙️ 💡 🚀 🎯 ✅ ⭐ 🔥 🌱 🌊 🏔️ 🎨 🧩 🔒 🗓️ ⏰ 💬 📣 🤝 ❤️ 🍀 ☕ 🏠 ✈️ 🎵 📷 🐙 🦄".split(" ");

function fmtUpdated(iso: string) {
  return new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
}

export function PageShell({
  page,
  admin,
  startEditing,
  children,
}: {
  page: ShellPage;
  admin: boolean;
  startEditing: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"view" | "edit">(admin && startEditing ? "edit" : "view");
  const [title, setTitle] = useState(page.title);
  const [icon, setIcon] = useState(page.icon);
  const [cover, setCover] = useState(page.cover);
  const [width, setWidth] = useState<PageWidth>(page.width);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [lockOpen, setLockOpen] = useState(false);
  const [menu, setMenu] = useState<null | "more" | "icon">(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const editorRef = useRef<Editor | null>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);

  // Strip ?edit=1 from the URL once we've used it.
  useEffect(() => {
    if (startEditing) window.history.replaceState(null, "", `/p/${page.id}`);
  }, [startEditing, page.id]);

  const enterEdit = () => {
    setTitle(page.title);
    setIcon(page.icon);
    setCover(page.cover);
    setWidth(page.width);
    setDirty(false);
    setSaveError(null);
    setMode("edit");
  };

  const save = useCallback(async () => {
    const editor = editorRef.current;
    if (!editor || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await savePageAction(page.id, { title, icon, cover, width, content: JSON.stringify(editor.getJSON()) });
      setDirty(false);
      startTransition(() => {
        router.refresh();
        setMode("view");
      });
      window.scrollTo({ top: 0 });
    } catch (e) {
      setSaveError((e as Error).message || "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  }, [page.id, title, icon, cover, width, saving, router]);

  const cancel = () => {
    if (dirty && !window.confirm("Discard your unsaved changes?")) return;
    setMode("view");
    setDirty(false);
  };

  // ⌘S / Ctrl+S to save, warn before leaving with unsaved work.
  useEffect(() => {
    if (mode !== "edit") return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [mode, save, dirty]);

  // Auto-grow the title.
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [title, mode]);

  const changeCover = async () => {
    const file = await pickFile();
    if (!file) return;
    setCoverBusy(true);
    try {
      setCover(await uploadImage(page.id, file));
      setDirty(true);
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setCoverBusy(false);
    }
  };

  const editing = mode === "edit";
  const shownCover = editing ? cover : page.cover;
  const shownIcon = editing ? icon : page.icon;
  const shownWidth = editing ? width : page.width;

  return (
    <>
      <Header admin={admin} next={`/p/${page.id}`}>
        <nav className="hidden min-w-0 items-center gap-1 text-sm text-stone-500 sm:flex">
          <ChevronRight className="size-4 flex-none text-stone-300" />
          <span className="truncate">
            {page.icon ? `${page.icon} ` : ""}
            {page.title || "Untitled"}
          </span>
          {page.locked ? <Lock className="ml-1 size-3.5 flex-none text-stone-400" /> : null}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          {admin && editing ? (
            <>
              <div className="mr-1 hidden items-center rounded-lg bg-stone-100 p-0.5 text-xs font-medium md:flex">
                {(["normal", "wide", "full"] as const).map((w) => (
                  <button
                    key={w}
                    className={`rounded-md px-2.5 py-1 capitalize transition ${
                      width === w ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"
                    }`}
                    onClick={() => {
                      setWidth(w);
                      setDirty(true);
                    }}
                  >
                    {w}
                  </button>
                ))}
              </div>
              <span className="hidden text-xs text-stone-400 lg:inline">{dirty ? "Unsaved changes" : "No changes"}</span>
              <button className="btn btn-ghost" onClick={cancel} disabled={saving}>
                Cancel
              </button>
              <button className="btn btn-accent" onClick={save} disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                Save
              </button>
            </>
          ) : admin ? (
            <>
              <button
                className="btn btn-ghost"
                onClick={() => setLockOpen(true)}
                title={page.locked ? "Password protected" : "Add a password"}
              >
                {page.locked ? <Lock className="size-4 text-indigo-600" /> : <LockOpen className="size-4" />}
                <span className="hidden sm:inline">{page.locked ? "Locked" : "Lock"}</span>
              </button>
              <Popover
                open={menu === "more"}
                onClose={() => setMenu(null)}
                align="end"
                className="w-48 p-1.5"
                trigger={
                  <button className="btn btn-ghost px-2" onClick={() => setMenu(menu === "more" ? null : "more")} aria-label="More">
                    <MoreHorizontal className="size-4" />
                  </button>
                }
              >
                <button
                  className="menu-item text-red-600"
                  onClick={async () => {
                    if (window.confirm("Delete this page and its images? This can't be undone.")) {
                      await deletePageAction(page.id);
                    }
                  }}
                >
                  <Trash2 className="size-4" /> Delete page
                </button>
              </Popover>
              <button className="btn btn-primary" onClick={enterEdit}>
                <Pencil className="size-4" /> Edit
              </button>
            </>
          ) : null}
        </div>
      </Header>

      {saveError ? (
        <div className="fixed left-1/2 top-16 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 shadow">
          {saveError}
          <button onClick={() => setSaveError(null)}>
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      {shownCover ? (
        <div className="group relative h-[30vh] min-h-48 max-h-[22rem] w-full overflow-hidden bg-stone-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shownCover} alt="" className="size-full object-cover" />
          {editing ? (
            <div className="absolute bottom-3 right-4 flex gap-1.5 opacity-0 transition group-hover:opacity-100">
              <button className="btn h-8 bg-white/90 text-xs shadow backdrop-blur hover:bg-white" onClick={changeCover} disabled={coverBusy}>
                {coverBusy ? <Loader2 className="size-3.5 animate-spin" /> : null} Change cover
              </button>
              <button
                className="btn h-8 bg-white/90 text-xs shadow backdrop-blur hover:bg-white"
                onClick={() => {
                  setCover(null);
                  setDirty(true);
                }}
              >
                Remove
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <main className="page-column pb-40" data-width={shownWidth}>
        <div className={shownCover ? (shownIcon ? "-mt-11" : "pt-10") : "pt-14 sm:pt-20"}>
          {editing ? (
            <div className="mb-3 flex gap-1 text-sm text-stone-400">
              {!icon ? (
                <Popover
                  open={menu === "icon"}
                  onClose={() => setMenu(null)}
                  className="w-72 p-2"
                  trigger={
                    <button className="btn btn-ghost h-8 px-2 text-stone-500" onClick={() => setMenu("icon")}>
                      <SmilePlus className="size-4" /> Add icon
                    </button>
                  }
                >
                  <EmojiGrid
                    onPick={(e) => {
                      setIcon(e);
                      setDirty(true);
                      setMenu(null);
                    }}
                  />
                </Popover>
              ) : null}
              {!cover ? (
                <button className="btn btn-ghost h-8 px-2 text-stone-500" onClick={changeCover} disabled={coverBusy}>
                  {coverBusy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} Add cover
                </button>
              ) : null}
            </div>
          ) : null}

          {shownIcon ? (
            editing ? (
              <Popover
                open={menu === "icon"}
                onClose={() => setMenu(null)}
                className="w-72 p-2"
                trigger={
                  <button
                    className="relative mb-3 rounded-xl text-6xl leading-none transition hover:bg-stone-100"
                    onClick={() => setMenu("icon")}
                    title="Change icon"
                  >
                    {icon}
                  </button>
                }
              >
                <EmojiGrid
                  onPick={(e) => {
                    setIcon(e);
                    setDirty(true);
                    setMenu(null);
                  }}
                />
                <button
                  className="menu-item mt-1 justify-center text-stone-500"
                  onClick={() => {
                    setIcon("");
                    setDirty(true);
                    setMenu(null);
                  }}
                >
                  Remove icon
                </button>
              </Popover>
            ) : (
              <div className="relative mb-3 text-6xl leading-none">{page.icon}</div>
            )
          ) : null}

          {editing ? (
            <textarea
              ref={titleRef}
              rows={1}
              value={title}
              placeholder="Untitled"
              onChange={(e) => {
                setTitle(e.target.value.replace(/\n/g, ""));
                setDirty(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const ed = editorRef.current;
                  if (ed) {
                    ed.commands.setTextSelection(1);
                    ed.view.focus();
                  }
                }
              }}
              className="w-full resize-none overflow-hidden bg-transparent text-4xl font-bold leading-tight tracking-tight text-stone-900 outline-none placeholder:text-stone-300 sm:text-[2.75rem]"
            />
          ) : (
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-stone-900 text-balance sm:text-[2.75rem]">
              {page.title || <span className="text-stone-300">Untitled</span>}
            </h1>
          )}

          {!editing ? (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-400">
              <span>Updated {fmtUpdated(page.updatedAt)}</span>
              <span aria-hidden>·</span>
              <span>{page.readingMinutes} min read</span>
              {page.locked ? (
                <>
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Lock className="size-3.5" /> Password protected
                  </span>
                </>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className={editing ? "mt-6" : "mt-10"}>
          {editing && page.content ? (
            <WikiEditor
              pageId={page.id}
              initialContent={page.content}
              onReady={(e) => (editorRef.current = e)}
              onDirty={() => setDirty(true)}
            />
          ) : (
            <article className="wiki-content">{children}</article>
          )}
        </div>

        {!editing && !admin ? (
          <div className="mt-24 border-t border-stone-100 pt-6 text-center text-xs text-stone-300">
            <Link href="/" className="hover:text-stone-500">
              ← All pages
            </Link>
          </div>
        ) : null}
      </main>

      {lockOpen ? <PasswordDialog pageId={page.id} locked={page.locked} onClose={() => setLockOpen(false)} /> : null}
    </>
  );
}

function EmojiGrid({ onPick }: { onPick: (e: string) => void }) {
  const [custom, setCustom] = useState("");
  return (
    <div>
      <div className="grid grid-cols-8 gap-0.5">
        {EMOJIS.map((e) => (
          <button key={e} className="grid size-8 place-items-center rounded-md text-xl hover:bg-stone-100" onClick={() => onPick(e)}>
            {e}
          </button>
        ))}
      </div>
      <form
        className="mt-2 flex gap-1.5 border-t border-stone-100 pt-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (custom.trim()) onPick(custom.trim().slice(0, 8));
        }}
      >
        <input className="input h-8 text-sm" placeholder="Or type any emoji" value={custom} onChange={(e) => setCustom(e.target.value)} />
        <button className="btn btn-outline h-8 px-3 text-xs">Use</button>
      </form>
    </div>
  );
}
