"use client";

import { Extension, type Editor, type Range } from "@tiptap/core";
import { ReactRenderer } from "@tiptap/react";
import Suggestion, { type SuggestionProps } from "@tiptap/suggestion";
import { PluginKey } from "@tiptap/pm/state";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  CalendarDays,
  Tag,
  CheckCircle2,
  CheckSquare,
  Clock,
  Code2,
  Globe,
  Heading1,
  Heading2,
  Heading3,
  ImageIcon,
  Info,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Table,
} from "lucide-react";
import { todayValue } from "./extensions/date";

export type SlashItem = {
  title: string;
  hint: string;
  keywords: string;
  icon: ReactNode;
  run: (editor: Editor, range: Range) => void;
};

/** Ask the toolbar to open one of its popovers (image upload, embed URL). */
export function openToolbarPanel(panel: "image" | "embed" | "link") {
  window.dispatchEvent(new CustomEvent("wiki:panel", { detail: panel }));
}

const ic = "size-4";

export const SLASH_ITEMS: SlashItem[] = [
  { title: "Text", hint: "Plain paragraph", keywords: "paragraph p", icon: <Pilcrow className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).setParagraph().run() },
  { title: "Heading 1", hint: "Big section heading", keywords: "h1 title", icon: <Heading1 className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 1 }).run() },
  { title: "Heading 2", hint: "Medium section heading", keywords: "h2 subtitle", icon: <Heading2 className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 2 }).run() },
  { title: "Heading 3", hint: "Small section heading", keywords: "h3", icon: <Heading3 className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 3 }).run() },
  { title: "Bulleted list", hint: "A simple list", keywords: "ul unordered bullet", icon: <List className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run() },
  { title: "Numbered list", hint: "A list with numbers", keywords: "ol ordered numbered", icon: <ListOrdered className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run() },
  { title: "Checklist", hint: "Track tasks", keywords: "todo task checkbox", icon: <CheckSquare className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).toggleTaskList().run() },
  { title: "Info panel", hint: "Highlight useful info", keywords: "callout panel info note", icon: <Info className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).setCallout("info").run() },
  { title: "Warning panel", hint: "Call out a risk", keywords: "callout panel warning caution", icon: <AlertTriangle className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).setCallout("warning").run() },
  { title: "Success panel", hint: "Celebrate or confirm", keywords: "callout panel success tip", icon: <CheckCircle2 className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).setCallout("success").run() },
  { title: "Quote", hint: "Capture a quote", keywords: "blockquote", icon: <Quote className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run() },
  { title: "Code block", hint: "Syntax-highlighted code", keywords: "code pre snippet", icon: <Code2 className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).toggleCodeBlock().run() },
  { title: "Table", hint: "Rows and columns", keywords: "table grid", icon: <Table className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { title: "Image", hint: "Upload or link an image", keywords: "image photo picture", icon: <ImageIcon className={ic} />, run: (e, r) => { e.chain().focus().deleteRange(r).run(); openToolbarPanel("image"); } },
  { title: "Embed", hint: "X post or author, YouTube, web page…", keywords: "embed tweet x twitter youtube video link bookmark iframe web", icon: <Globe className={ic} />, run: (e, r) => { e.chain().focus().deleteRange(r).run(); openToolbarPanel("embed"); } },
  { title: "Date", hint: "Insert a date", keywords: "date today calendar", icon: <CalendarDays className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).insertDate().run() },
  { title: "Date & time", hint: "Insert a date and time", keywords: "time datetime now", icon: <Clock className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).insertDate({ value: todayValue(true) }).run() },
  { title: "Status", hint: "Coloured status badge", keywords: "status lozenge badge label tag pill", icon: <Tag className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).insertStatus().run() },
  { title: "Divider", hint: "Separate sections", keywords: "hr rule line divider", icon: <Minus className={ic} />, run: (e, r) => e.chain().focus().deleteRange(r).setHorizontalRule().run() },
];

type MenuHandle = { onKeyDown: (e: KeyboardEvent) => boolean };

const SlashMenu = forwardRef<MenuHandle, SuggestionProps<SlashItem>>(function SlashMenu(props, ref) {
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => setIndex(0), [props.items]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  useImperativeHandle(ref, () => ({
    onKeyDown(e) {
      const n = props.items.length;
      if (!n) return false;
      if (e.key === "ArrowDown") return setIndex((i) => (i + 1) % n), true;
      if (e.key === "ArrowUp") return setIndex((i) => (i - 1 + n) % n), true;
      if (e.key === "Enter" || e.key === "Tab") {
        props.command(props.items[index]);
        return true;
      }
      return false;
    },
  }));

  if (!props.items.length) {
    return <div className="menu-surface w-64 p-3 text-sm text-stone-500">No matching blocks</div>;
  }

  return (
    <div ref={listRef} className="menu-surface max-h-80 w-72 overflow-y-auto p-1.5">
      <div className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-400">Insert</div>
      {props.items.map((item, i) => (
        <button
          key={item.title}
          data-index={i}
          data-selected={i === index}
          className="menu-item"
          onMouseEnter={() => setIndex(i)}
          onMouseDown={(e) => {
            e.preventDefault();
            props.command(item);
          }}
        >
          <span className="menu-icon">{item.icon}</span>
          <span className="min-w-0">
            <span className="block font-medium leading-tight">{item.title}</span>
            <span className="block truncate text-xs text-stone-500">{item.hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
});

function place(el: HTMLElement, rect: DOMRect | null | undefined) {
  if (!rect) return;
  const h = el.offsetHeight || 320;
  const below = rect.bottom + 8 + h < window.innerHeight;
  el.style.left = `${Math.min(rect.left, window.innerWidth - 300)}px`;
  el.style.top = below ? `${rect.bottom + 8}px` : `${Math.max(8, rect.top - h - 8)}px`;
}

export const SlashCommand = Extension.create({
  name: "slashCommand",
  addProseMirrorPlugins() {
    return [
      Suggestion<SlashItem>({
        editor: this.editor,
        pluginKey: new PluginKey("slashCommand"),
        char: "/",
        allow: ({ state, range }) => {
          const $from = state.doc.resolve(range.from);
          return !$from.parent.type.spec.code;
        },
        items: ({ query }) => {
          const q = query.toLowerCase().trim();
          if (!q) return SLASH_ITEMS;
          return SLASH_ITEMS.filter(
            (i) => i.title.toLowerCase().includes(q) || i.keywords.includes(q),
          );
        },
        command: ({ editor, range, props }) => props.run(editor, range),
        render: () => {
          let renderer: ReactRenderer<MenuHandle, SuggestionProps<SlashItem>> | null = null;
          let wrap: HTMLDivElement | null = null;
          return {
            onStart(props) {
              renderer = new ReactRenderer(SlashMenu, { props, editor: props.editor });
              wrap = document.createElement("div");
              wrap.style.position = "fixed";
              wrap.style.zIndex = "60";
              wrap.appendChild(renderer.element);
              document.body.appendChild(wrap);
              requestAnimationFrame(() => wrap && place(wrap, props.clientRect?.()));
            },
            onUpdate(props) {
              renderer?.updateProps(props);
              if (wrap) place(wrap, props.clientRect?.());
            },
            onKeyDown(props) {
              if (props.event.key === "Escape") {
                wrap?.remove();
                return true;
              }
              return renderer?.ref?.onKeyDown(props.event) ?? false;
            },
            onExit() {
              wrap?.remove();
              renderer?.destroy();
              wrap = null;
              renderer = null;
            },
          };
        },
      }),
    ];
  },
});
