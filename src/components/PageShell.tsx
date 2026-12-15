"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import {
  Check,
  ChevronRight,
  CloudOff,
  History,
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
import { deletePageAction } from "@/app/actions";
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

  /* ---------- Autosave ---------- */
  const [autoState, setAutoState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const seq = useRef(0);
  const meta = useRef({ title: page.title, icon: page.icon, cover: page.cover, width: page.width });
  const inflight = useRef<Promise<boolean> | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftKey = `wiki-draft-${page.id}`;

  useEffect(() => {
    meta.current = { title, icon, cover, width };
  }, [title, icon, cover, width]);

  const payload = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return null;
    return { ...meta.current, content: JSON.stringify(editor.getJSON()) };
  }, []);

  const writeDraft = useCallback(() => {
    const p = payload();
    if (!p) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify({ ...p, at: Date.now() }));
    } catch {}
  }, [payload, draftKey]);

  /** Send the current page to the server. Resolves true when it's stored. */
  const persist = useCallback(
    async (opts: { keepalive?: boolean } = {}): Promise<boolean> => {
      if (inflight.current) await inflight.current;
      const p = payload();
      if (!p) return false;
      const startSeq = seq.current;
      setAutoState("saving");
      const run = (async () => {
        try {
          const res = await fetch(`/api/pages/${page.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(p),
            keepalive: opts.keepalive && p.content.length < 60_000,
          });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.error || `Couldn't save (${res.status}).`);
          }
          if (seq.current === startSeq) {
            setDirty(false);
            try {
              localStorage.removeItem(draftKey);
            } catch {}
          }
          setSavedAt(new Date());
          setAutoState("saved");
          return true;
        } catch (e) {
          writeDraft();
          setAutoState("error");
          setSaveError((e as Error).message || "Couldn't save. Your changes are kept on this device.");
          return false;
        }
      })();
      inflight.current = run;
      const ok = await run;
      inflight.current = null;
      return ok;
    },
    [payload, page.id, draftKey, writeDraft],
  );

  const markDirty = useCallback(() => {
    seq.current++;
    setDirty(true);
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(writeDraft, 400);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void persist(), 1500);
  }, [persist, writeDraft]);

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
    setAutoState("idle");
    setDraft(readDraft(draftKey, page.updatedAt));
    setMode("edit");
  };

  // A page opened straight into editing (new page, ?edit=1) checks for a draft too.
  useEffect(() => {
    if (!(admin && startEditing)) return;
    const t = setTimeout(() => setDraft(readDraft(draftKey, page.updatedAt)), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restoreDraft = () => {
    const editor = editorRef.current;
    if (!draft || !editor) return;
    setTitle(draft.title);
    setIcon(draft.icon);
    setCover(draft.cover);
    setWidth(draft.width);
    meta.current = { title: draft.title, icon: draft.icon, cover: draft.cover, width: draft.width };
    try {
      editor.commands.setContent(JSON.parse(draft.content));
    } catch {}
    setDraft(null);
    markDirty();
  };

  const discardDraft = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    setDraft(null);
  };

  /** Save anything outstanding and go back to reading. */
  const save = useCallback(async () => {
    if (!editorRef.current || saving) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaving(true);
    setSaveError(null);
    const ok = dirty || seq.current > 0 ? await persist() : true;
    setSaving(false);
    if (!ok) return;
    seq.current = 0;
    startTransition(() => {
      router.refresh();
      setMode("view");
    });
    window.scrollTo({ top: 0 });
  }, [saving, dirty, persist, router]);


  // ⌘S / Ctrl+S to save, warn before leaving with unsaved work.
  useEffect(() => {
    if (mode !== "edit") return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (saveTimer.current) clearTimeout(saveTimer.current);
        void persist();
      }
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        writeDraft();
        e.preventDefault();
      }
    };
    const onHide = () => {
      if (document.visibilityState === "hidden" && dirty) {
        writeDraft();
        if (saveTimer.current) clearTimeout(saveTimer.current);
        void persist({ keepalive: true });
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [mode, persist, writeDraft, dirty]);

  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (draftTimer.current) clearTimeout(draftTimer.current);
    },
    [],
  );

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
      markDirty();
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
                      markDirty();
                    }}
                  >
                    {w}
                  </button>
                ))}
              </div>
              <SaveStatus state={autoState} dirty={dirty} savedAt={savedAt} />
              <button className="btn btn-accent" onClick={save} disabled={saving} title="Save and switch to reading (⌘S saves without leaving)">
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                Done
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
                  markDirty();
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
                      markDirty();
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
                    markDirty();
                    setMenu(null);
                  }}
                />
                <button
                  className="menu-item mt-1 justify-center text-stone-500"
                  onClick={() => {
                    setIcon("");
                    markDirty();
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
                markDirty();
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

        {editing && draft ? (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <History className="size-4 flex-none" />
            <span className="flex-1">
              You have unsaved changes on this device from {draftTime(draft.at)}.
            </span>
            <button className="btn btn-ghost h-8" onClick={discardDraft}>
              Discard
            </button>
            <button className="btn btn-accent h-8" onClick={restoreDraft}>
              Restore
            </button>
          </div>
        ) : null}

        <div className={editing ? "mt-6" : "mt-10"}>
          {editing && page.content ? (
            <WikiEditor
              pageId={page.id}
              initialContent={page.content}
              onReady={(e) => (editorRef.current = e)}
              onDirty={markDirty}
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

type Draft = { title: string; icon: string; cover: string | null; width: PageWidth; content: string; at: number };

/** A local backup newer than the saved page, if there is one. */
function readDraft(key: string, updatedAt: string): Draft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    if (!d?.content || !(d.at > Date.parse(updatedAt))) return null;
    return d;
  } catch {
    return null;
  }
}

function draftTime(at: number) {
  const d = new Date(at);
  const sameDay = d.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat("en-AU", sameDay ? { hour: "numeric", minute: "2-digit" } : { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(d);
}

function SaveStatus({ state, dirty, savedAt }: { state: "idle" | "saving" | "saved" | "error"; dirty: boolean; savedAt: Date | null }) {
  let body: ReactNode;
  if (state === "saving") {
    body = (
      <>
        <Loader2 className="size-3 animate-spin" /> Saving…
      </>
    );
  } else if (state === "error") {
    body = (
      <span className="flex items-center gap-1 text-amber-600">
        <CloudOff className="size-3.5" /> Not saved · kept on this device
      </span>
    );
  } else if (dirty) {
    body = "Editing…";
  } else if (savedAt) {
    body = (
      <>
        <Check className="size-3.5 text-emerald-500" /> Saved {new Intl.DateTimeFormat("en-AU", { hour: "numeric", minute: "2-digit" }).format(savedAt)}
      </>
    );
  } else {
    body = "Autosave on";
  }
  return <span className="mr-1 hidden items-center gap-1 text-xs text-stone-400 md:flex">{body}</span>;
}
