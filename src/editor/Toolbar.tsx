"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CalendarDays,
  Tag,
  CheckSquare,
  ChevronDown,
  Code,
  Code2,
  Download,
  FileDown,
  FileUp,
  Globe,
  Highlighter,
  ImageIcon,
  Info,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table,
  Underline,
  Undo2,
  Copy,
  FileCode2,
} from "lucide-react";
import { Popover } from "@/components/Popover";
import { pickFile, uploadImage } from "./upload";
import { insertEmbedFromUrl } from "./embed-insert";
import { isHttpUrl } from "@/lib/embeds";

function Btn({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="tb-btn"
      data-active={active ? "true" : undefined}
      disabled={disabled}
      title={title}
      aria-label={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

const BLOCKS = [
  { label: "Paragraph", level: 0, cls: "text-sm" },
  { label: "Heading 1", level: 1, cls: "text-xl font-semibold" },
  { label: "Heading 2", level: 2, cls: "text-lg font-semibold" },
  { label: "Heading 3", level: 3, cls: "text-base font-semibold" },
  { label: "Heading 4", level: 4, cls: "text-sm font-semibold" },
] as const;

export function Toolbar({
  editor,
  pageId,
  onMarkdownImport,
}: {
  editor: Editor;
  pageId: string;
  onMarkdownImport: () => void;
}) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      level: ([1, 2, 3, 4] as const).find((l) => e.isActive("heading", { level: l })) ?? 0,
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      highlight: e.isActive("highlight"),
      link: e.isActive("link"),
      left: e.isActive({ textAlign: "left" }),
      center: e.isActive({ textAlign: "center" }),
      right: e.isActive({ textAlign: "right" }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      task: e.isActive("taskList"),
      quote: e.isActive("blockquote"),
      callout: e.isActive("callout"),
      codeBlock: e.isActive("codeBlock"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const [panel, setPanel] = useState<null | "block" | "link" | "image" | "embed" | "md">(null);
  const close = useCallback(() => setPanel(null), []);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onPanel = (e: Event) => {
      const p = (e as CustomEvent).detail as "image" | "embed" | "link";
      setUrl(p === "link" ? (editor.getAttributes("link").href ?? "") : "");
      setError(null);
      setPanel(p);
    };
    window.addEventListener("wiki:panel", onPanel);
    return () => window.removeEventListener("wiki:panel", onPanel);
  }, [editor]);

  const open = (p: typeof panel) => {
    setError(null);
    setUrl(p === "link" ? (editor.getAttributes("link").href ?? "") : "");
    setPanel(panel === p ? null : p);
  };

  const applyLink = () => {
    const href = url.trim();
    if (!href) editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else {
      const full = /^(https?:|mailto:|tel:|\/|#)/.test(href) ? href : `https://${href}`;
      if (editor.state.selection.empty && !editor.isActive("link")) {
        editor
          .chain()
          .focus()
          .insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href: full } }] })
          .run();
      } else {
        editor.chain().focus().extendMarkRange("link").setLink({ href: full }).run();
      }
    }
    close();
  };

  const uploadAndInsert = async () => {
    const file = await pickFile();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const src = await uploadImage(pageId, file);
      editor.chain().focus().setImage({ src, alt: file.name.replace(/\.\w+$/, "") }).run();
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const insertImageUrl = () => {
    if (!isHttpUrl(url)) return setError("Enter a full image URL starting with https://");
    editor.chain().focus().setImage({ src: url.trim() }).run();
    close();
  };

  const insertEmbed = async () => {
    if (!isHttpUrl(url)) return setError("Enter a full URL starting with https://");
    setBusy(true);
    await insertEmbedFromUrl(editor, url);
    setBusy(false);
    close();
  };

  const md = () => editor.getMarkdown();
  const copyMarkdown = async () => {
    await navigator.clipboard.writeText(md());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const downloadMarkdown = () => {
    const blob = new Blob([md()], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "page.md";
    a.click();
    URL.revokeObjectURL(a.href);
    close();
  };
  const importMarkdownFile = async () => {
    const file = await pickFile(".md,.markdown,text/markdown,text/plain");
    if (!file) return;
    const text = await file.text();
    editor.chain().focus().insertContent(text, { contentType: "markdown" }).run();
    close();
  };

  const current = BLOCKS.find((b) => b.level === s.level) ?? BLOCKS[0];

  return (
    <div className="flex flex-wrap items-center gap-0.5 py-1.5">
      <Btn title="Undo (⌘Z)" onClick={() => editor.chain().focus().undo().run()} disabled={!s.canUndo}>
        <Undo2 className="size-4" />
      </Btn>
      <Btn title="Redo (⌘⇧Z)" onClick={() => editor.chain().focus().redo().run()} disabled={!s.canRedo}>
        <Redo2 className="size-4" />
      </Btn>
      <span className="tb-sep" />

      <Popover
        open={panel === "block"}
        onClose={close}
        className="w-48 p-1.5"
        trigger={
          <button
            type="button"
            className="tb-btn w-32 justify-between px-2.5"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => open("block")}
          >
            <span>{current.label}</span>
            <ChevronDown className="size-3.5 opacity-60" />
          </button>
        }
      >
        {BLOCKS.map((b) => (
          <button
            key={b.label}
            type="button"
            className="menu-item"
            data-selected={b.level === s.level}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (b.level === 0) editor.chain().focus().setParagraph().run();
              else editor.chain().focus().setHeading({ level: b.level }).run();
              close();
            }}
          >
            <span className={b.cls}>{b.label}</span>
          </button>
        ))}
      </Popover>
      <span className="tb-sep" />

      <Btn title="Bold (⌘B)" active={s.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold className="size-4" />
      </Btn>
      <Btn title="Italic (⌘I)" active={s.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic className="size-4" />
      </Btn>
      <Btn title="Underline (⌘U)" active={s.underline} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <Underline className="size-4" />
      </Btn>
      <Btn title="Strikethrough" active={s.strike} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough className="size-4" />
      </Btn>
      <Btn title="Highlight" active={s.highlight} onClick={() => editor.chain().focus().toggleHighlight().run()}>
        <Highlighter className="size-4" />
      </Btn>
      <Btn title="Inline code" active={s.code} onClick={() => editor.chain().focus().toggleCode().run()}>
        <Code className="size-4" />
      </Btn>

      <Popover
        open={panel === "link"}
        onClose={close}
        className="w-80 p-3"
        trigger={
          <Btn title="Link (⌘K)" active={s.link} onClick={() => open("link")}>
            <Link2 className="size-4" />
          </Btn>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyLink();
          }}
          className="flex gap-2"
        >
          <input
            autoFocus
            className="input h-9"
            placeholder="Paste or type a link"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button className="btn btn-primary h-9" type="submit">
            {url ? "Apply" : "Remove"}
          </button>
        </form>
      </Popover>
      <span className="tb-sep" />

      <Btn title="Align left" active={s.left} onClick={() => editor.chain().focus().setTextAlign("left").run()}>
        <AlignLeft className="size-4" />
      </Btn>
      <Btn title="Align centre" active={s.center} onClick={() => editor.chain().focus().setTextAlign("center").run()}>
        <AlignCenter className="size-4" />
      </Btn>
      <Btn title="Align right" active={s.right} onClick={() => editor.chain().focus().setTextAlign("right").run()}>
        <AlignRight className="size-4" />
      </Btn>
      <span className="tb-sep" />

      <Btn title="Bulleted list" active={s.bullet} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List className="size-4" />
      </Btn>
      <Btn title="Numbered list" active={s.ordered} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered className="size-4" />
      </Btn>
      <Btn title="Checklist" active={s.task} onClick={() => editor.chain().focus().toggleTaskList().run()}>
        <CheckSquare className="size-4" />
      </Btn>
      <span className="tb-sep" />

      <Btn title="Quote" active={s.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        <Quote className="size-4" />
      </Btn>
      <Btn title="Info panel" active={s.callout} onClick={() => editor.chain().focus().toggleCallout("info").run()}>
        <Info className="size-4" />
      </Btn>
      <Btn title="Code block" active={s.codeBlock} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
        <Code2 className="size-4" />
      </Btn>
      <Btn title="Divider" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
        <Minus className="size-4" />
      </Btn>
      <span className="tb-sep" />

      <Popover
        open={panel === "image"}
        onClose={close}
        className="w-80 space-y-3 p-3"
        trigger={
          <Btn title="Image" onClick={() => open("image")}>
            <ImageIcon className="size-4" />
          </Btn>
        }
      >
        <button type="button" className="btn btn-accent w-full justify-center" onClick={uploadAndInsert} disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
          Upload an image
        </button>
        <div className="flex items-center gap-2 text-xs text-stone-400">
          <span className="h-px flex-1 bg-stone-200" /> or paste a link <span className="h-px flex-1 bg-stone-200" />
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            insertImageUrl();
          }}
        >
          <input className="input h-9" placeholder="https://…/photo.jpg" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button className="btn btn-primary h-9" type="submit">
            Add
          </button>
        </form>
        {error ? <p className="text-xs text-red-600">{error}</p> : null}
        <p className="text-xs text-stone-400">Tip: you can also paste or drag images straight into the page.</p>
      </Popover>

      <Btn
        title="Table"
        onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
      >
        <Table className="size-4" />
      </Btn>

      <Popover
        open={panel === "embed"}
        onClose={close}
        className="w-96 space-y-3 p-3"
        trigger={
          <Btn title="Embed a tweet, video or web page" onClick={() => open("embed")}>
            <Globe className="size-4" />
          </Btn>
        }
      >
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            insertEmbed();
          }}
        >
          <input
            autoFocus
            className="input h-9"
            placeholder="Paste a link to embed"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button className="btn btn-primary h-9" type="submit" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : "Embed"}
          </button>
        </form>
        {error ? <p className="text-xs text-red-600">{error}</p> : null}
        <p className="text-xs leading-relaxed text-stone-400">
          Works with X posts (saved with playable video), X profiles (author cards), Reddit, YouTube, Vimeo, Loom, Spotify, Figma, CodePen and Google Maps. Any other link
          becomes a preview card.
        </p>
      </Popover>

      <Btn title="Date" onClick={() => editor.chain().focus().insertDate().run()}>
        <CalendarDays className="size-4" />
      </Btn>
      <Btn title="Status" onClick={() => editor.chain().focus().insertStatus().run()}>
        <Tag className="size-4" />
      </Btn>
      <span className="tb-sep" />

      <Popover
        open={panel === "md"}
        onClose={close}
        align="end"
        className="w-60 p-1.5"
        trigger={
          <button
            type="button"
            className="tb-btn px-2"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => open("md")}
            title="Markdown"
          >
            <FileCode2 className="size-4" /> Markdown <ChevronDown className="size-3.5 opacity-60" />
          </button>
        }
      >
        <button
          type="button"
          className="menu-item"
          onClick={() => {
            close();
            onMarkdownImport();
          }}
        >
          <FileCode2 className="size-4 text-stone-500" /> Paste Markdown…
        </button>
        <button type="button" className="menu-item" onClick={importMarkdownFile}>
          <FileUp className="size-4 text-stone-500" /> Import .md file
        </button>
        <button type="button" className="menu-item" onClick={copyMarkdown}>
          <Copy className="size-4 text-stone-500" /> {copied ? "Copied!" : "Copy as Markdown"}
        </button>
        <button type="button" className="menu-item" onClick={downloadMarkdown}>
          <Download className="size-4 text-stone-500" /> Download .md
        </button>
        <div className="mx-2 my-1 border-t border-stone-100" />
        <p className="flex gap-2 px-2 py-1.5 text-xs leading-relaxed text-stone-400">
          <FileDown className="mt-0.5 size-3.5 flex-none" />
          Markdown shortcuts work as you type: # heading, **bold**, - list, [] task, &gt; quote, ``` code.
        </p>
      </Popover>
    </div>
  );
}
