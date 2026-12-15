"use client";

import { useEffect, useRef, useState } from "react";
import { EditorContent, ReactNodeViewRenderer, useEditor, type Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import { Markdown } from "@tiptap/markdown";
import { Placeholder } from "@tiptap/extensions";
import { Loader2, X } from "lucide-react";
import { baseExtensions } from "./base";
import { Embed } from "./extensions/embed";
import { EmbedNodeView } from "./EmbedNodeView";
import { SlashCommand } from "./SlashCommand";
import { Toolbar } from "./Toolbar";
import {
  CalloutBubble,
  CodeBubble,
  DateBubble,
  StatusBubble,
  EmbedBubble,
  ImageBubble,
  LinkBubble,
  TableBubble,
} from "./menus/Bubbles";
import { uploadImage } from "./upload";
import { insertEmbedFromUrl } from "./embed-insert";
import { detectEmbed } from "@/lib/embeds";

const MD_HINT =
  /(^|\n)\s{0,3}(#{1,6}\s|[-*+]\s|\d+\.\s|>\s|```|\|.*\|)|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|!\[[^\]]*\]\([^)]+\)/;

const EditorEmbed = Embed.extend({
  addNodeView() {
    return ReactNodeViewRenderer(EmbedNodeView);
  },
});

export function WikiEditor({
  pageId,
  initialContent,
  onReady,
  onDirty,
  toolbarTop = 56,
}: {
  pageId: string;
  initialContent: JSONContent;
  onReady: (editor: Editor) => void;
  onDirty: () => void;
  toolbarTop?: number;
}) {
  const editorRef = useRef<Editor | null>(null);
  const [uploads, setUploads] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [mdOpen, setMdOpen] = useState(false);
  const [mdText, setMdText] = useState("");

  const uploadFiles = async (files: File[], pos?: number) => {
    const editor = editorRef.current;
    if (!editor) return;
    setUploadError(null);
    for (const file of files) {
      setUploads((n) => n + 1);
      try {
        const src = await uploadImage(pageId, file);
        const node = { type: "image", attrs: { src, alt: file.name.replace(/\.\w+$/, "") } };
        if (typeof pos === "number") editor.chain().focus().insertContentAt(pos, node).run();
        else editor.chain().focus().insertContent(node).run();
      } catch (e) {
        setUploadError((e as Error).message);
      } finally {
        setUploads((n) => n - 1);
      }
    }
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      ...baseExtensions({ embed: EditorEmbed }),
      Markdown,
      Placeholder.configure({
        placeholder: ({ node, pos }) => {
          if (node.type.name === "heading") return `Heading ${node.attrs.level}`;
          return pos === 0 ? "Start writing, or type / for blocks, images, tables, embeds and dates…" : "Type / for commands";
        },
        includeChildren: false,
      }),
      SlashCommand,
    ],
    content: initialContent,
    editorProps: {
      attributes: { spellcheck: "true" },
      handlePaste(view, event) {
        const editor = editorRef.current;
        if (!editor) return false;
        const dt = event.clipboardData;
        if (!dt) return false;

        const images = Array.from(dt.files).filter((f) => f.type.startsWith("image/"));
        if (images.length) {
          event.preventDefault();
          uploadFiles(images);
          return true;
        }

        if (dt.types.includes("text/html")) return false;
        const text = dt.getData("text/plain");
        if (!text) return false;
        if (editor.isActive("codeBlock")) return false;

        // A lone tweet / video URL pasted on an empty line becomes an embed.
        const trimmed = text.trim();
        const { $from, empty } = view.state.selection;
        if (empty && $from.parent.type.name === "paragraph" && $from.parent.content.size === 0 && !/\s/.test(trimmed)) {
          const info = detectEmbed(trimmed);
          if (info && info.kind !== "bookmark") {
            event.preventDefault();
            insertEmbedFromUrl(editor, trimmed);
            return true;
          }
        }

        if (MD_HINT.test(text)) {
          event.preventDefault();
          editor.chain().focus().insertContent(text, { contentType: "markdown" }).run();
          return true;
        }
        return false;
      },
      handleDrop(view, event, _slice, moved) {
        if (moved) return false;
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (!files.length) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        uploadFiles(files, pos);
        return true;
      },
    },
    onUpdate: () => onDirty(),
  });

  useEffect(() => {
    if (!editor) return;
    editorRef.current = editor;
    onReady(editor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  if (!editor) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-stone-400">
        <Loader2 className="size-4 animate-spin" /> Loading editor…
      </div>
    );
  }

  return (
    <>
      <div
        className="sticky z-30 -mx-3 mb-8 rounded-xl border border-stone-200/80 bg-white/90 px-2 shadow-[0_4px_16px_-8px_rgb(0_0_0/0.12)] backdrop-blur-xl"
        style={{ top: toolbarTop + 8 }}
      >
        <Toolbar editor={editor} pageId={pageId} onMarkdownImport={() => setMdOpen(true)} />
      </div>

      <div className="wiki-content">
        <EditorContent editor={editor} />
      </div>

      <ImageBubble editor={editor} />
      <EmbedBubble editor={editor} />
      <DateBubble editor={editor} />
      <StatusBubble editor={editor} />
      <TableBubble editor={editor} />
      <LinkBubble editor={editor} />
      <CalloutBubble editor={editor} />
      <CodeBubble editor={editor} />

      {uploads > 0 || uploadError ? (
        <div className="menu-surface fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 px-4 py-2.5 text-sm">
          {uploads > 0 ? (
            <>
              <Loader2 className="size-4 animate-spin text-indigo-500" /> Uploading image…
            </>
          ) : (
            <>
              <span className="text-red-600">{uploadError}</span>
              <button className="tb-btn" onClick={() => setUploadError(null)}>
                <X className="size-4" />
              </button>
            </>
          )}
        </div>
      ) : null}

      {mdOpen ? (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-stone-900/30 p-4 backdrop-blur-sm" onMouseDown={() => setMdOpen(false)}>
          <div className="menu-surface w-full max-w-2xl p-5" onMouseDown={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold tracking-tight">Paste Markdown</h2>
            <p className="mt-1 text-sm text-stone-500">It will be converted and inserted where your cursor is.</p>
            <textarea
              autoFocus
              value={mdText}
              onChange={(e) => setMdText(e.target.value)}
              className="input mt-4 h-72 resize-y py-3 font-mono text-[13px] leading-relaxed"
              placeholder={"# Heading\n\nSome **bold** text, a [link](https://example.com) and a list:\n\n- one\n- two\n\n| A | B |\n|---|---|\n| 1 | 2 |"}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setMdOpen(false)}>
                Cancel
              </button>
              <button
                className="btn btn-accent"
                disabled={!mdText.trim()}
                onClick={() => {
                  editor.chain().focus().insertContent(mdText, { contentType: "markdown" }).run();
                  setMdText("");
                  setMdOpen(false);
                }}
              >
                Insert
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
