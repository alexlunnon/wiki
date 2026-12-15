"use client";

import { useState, type ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { NodeSelection } from "@tiptap/pm/state";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  ExternalLink,
  Link2Off,
  Pencil,
  RectangleHorizontal,
  Square,
  SquareDashed,
  Trash2,
  Merge,
  Split,
  PanelTop,
  Clock,
  Maximize2,
  Minimize2,
  StretchHorizontal,
  RefreshCw,
  PaintBucket,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ArrowUpDown,
  Ban,
} from "lucide-react";
import type { WikiImageAttrs } from "../extensions/image";
import { CELL_COLORS, colorCells, cycleDefaultSort, tableContext, type ColorScope } from "../extensions/table-colors";
import { STATUS_COLORS, STATUS_PRESETS, type StatusAttrs } from "../extensions/status";
import type { EmbedAttrs } from "../extensions/embed";
import { CALLOUT_VARIANTS } from "../extensions/callout";
import { DATE_COLORS, hasTime, localTz, type DateAttrs } from "../extensions/date";
import { openToolbarPanel } from "../SlashCommand";
import { detectEmbed, hostOf } from "@/lib/embeds";
import { fetchProfile, fetchTweetSnapshot } from "../embed-insert";

function B({
  title,
  active,
  onClick,
  children,
  danger,
}: {
  title: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      className={`tb-btn ${danger ? "hover:!bg-red-50 hover:!text-red-600" : ""}`}
      data-active={active ? "true" : undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

const Sep = () => <span className="tb-sep" />;
const bar = "menu-surface flex items-center gap-0.5 p-1";

function isNodeSelected(editor: Editor, name: string) {
  const sel = editor.state.selection;
  return sel instanceof NodeSelection && sel.node.type.name === name;
}

/* ---------------------------------------------------------------- Image */

const SIZES = [
  { v: "small", label: "S", title: "Small" },
  { v: "medium", label: "M", title: "Fit to text" },
  { v: "wide", label: "Wide", title: "Wide" },
  { v: "full", label: "Full", title: "Full width" },
] as const;

export function ImageBubble({ editor }: { editor: Editor }) {
  const attrs = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      isNodeSelected(e, "image") ? (e.getAttributes("image") as WikiImageAttrs) : null,
  });
  const up = (a: Partial<WikiImageAttrs>) => editor.chain().updateImage(a).run();

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="imageBubble"
      shouldShow={({ editor: e }) => isNodeSelected(e, "image")}
      options={{ placement: "top", offset: 10 }}
    >
      {attrs ? (
        <div className="menu-surface w-[min(92vw,34rem)] p-1.5">
          <div className="flex flex-wrap items-center gap-0.5">
            {SIZES.map((s) => (
              <B key={s.v} title={s.title} active={attrs.size === s.v} onClick={() => up({ size: s.v })}>
                <span className="px-0.5">{s.label}</span>
              </B>
            ))}
            {attrs.size === "small" ? (
              <>
                <Sep />
                <B title="Float left" active={attrs.align === "left"} onClick={() => up({ align: "left" })}>
                  <AlignLeft className="size-4" />
                </B>
                <B title="Centre" active={attrs.align === "center"} onClick={() => up({ align: "center" })}>
                  <AlignCenter className="size-4" />
                </B>
                <B title="Float right" active={attrs.align === "right"} onClick={() => up({ align: "right" })}>
                  <AlignRight className="size-4" />
                </B>
              </>
            ) : null}
            <Sep />
            <B title="Rounded corners" active={attrs.rounded} onClick={() => up({ rounded: !attrs.rounded })}>
              <Square className="size-4" style={{ borderRadius: 6 }} />
            </B>
            <B title="Shadow" active={attrs.shadow} onClick={() => up({ shadow: !attrs.shadow })}>
              <RectangleHorizontal className="size-4" />
            </B>
            <B title="Frame" active={attrs.border} onClick={() => up({ border: !attrs.border })}>
              <SquareDashed className="size-4" />
            </B>
            <Sep />
            <B title="Delete image" danger onClick={() => editor.chain().focus().deleteSelection().run()}>
              <Trash2 className="size-4" />
            </B>
          </div>
          <CaptionInput
            key={`${attrs.src}|${attrs.caption ?? ""}`}
            initial={attrs.caption ?? ""}
            onCommit={(c, done) => {
              up({ caption: c || null, alt: c || attrs.alt });
              if (done) editor.chain().focus(editor.state.selection.to).run();
            }}
          />
        </div>
      ) : (
        <div />
      )}
    </BubbleMenu>
  );
}

function CaptionInput({ initial, onCommit }: { initial: string; onCommit: (c: string, done?: boolean) => void }) {
  const [caption, setCaption] = useState(initial);
  return (
    <form
      className="mt-1.5 flex gap-1.5 border-t border-stone-100 pt-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        onCommit(caption.trim(), true);
      }}
    >
      <input
        className="input h-8 text-[13px]"
        placeholder="Add a caption… (press Enter)"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        onBlur={() => caption.trim() !== initial && onCommit(caption.trim())}
      />
    </form>
  );
}

/* ---------------------------------------------------------------- Embed */

export function EmbedBubble({ editor }: { editor: Editor }) {
  const attrs = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      isNodeSelected(e, "embed") ? (e.getAttributes("embed") as EmbedAttrs) : null,
  });
  const up = (a: Partial<EmbedAttrs>) => editor.chain().updateEmbed(a).run();
  const canFrame = attrs && attrs.kind !== "tweet" && attrs.kind !== "xprofile";
  const [editingCard, setEditingCard] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    if (!attrs) return;
    setRefreshing(true);
    if (attrs.kind === "tweet" && attrs.tweetId) up(await fetchTweetSnapshot(attrs.tweetId));
    if (attrs.kind === "xprofile" && attrs.handle) up(await fetchProfile(attrs.handle));
    setRefreshing(false);
  };

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="embedBubble"
      shouldShow={({ editor: e }) => isNodeSelected(e, "embed")}
      options={{ placement: "top", offset: 10 }}
    >
      {attrs ? (
        <div className="flex flex-col items-center gap-1.5">
        <div className={bar}>
          <span className="max-w-40 truncate px-2 text-xs text-stone-500">
            {attrs.kind === "tweet" ? "Post on X" : attrs.kind === "xprofile" ? "X author" : attrs.provider || hostOf(attrs.url)}
          </span>
          <Sep />
          {attrs.kind === "tweet" || attrs.kind === "xprofile" ? (
            <>
              {(attrs.kind === "tweet" && attrs.data) || attrs.kind === "xprofile" ? (
                <>
                  <B title="Short card" active={attrs.display !== "full"} onClick={() => up({ display: "compact" })}>
                    <span className="px-1">Compact</span>
                  </B>
                  <B title={attrs.kind === "tweet" ? "X's full post layout" : "Full card with banner"} active={attrs.display === "full"} onClick={() => up({ display: "full" })}>
                    <span className="px-1">{attrs.kind === "tweet" ? "Full post" : "Full"}</span>
                  </B>
                  <Sep />
                </>
              ) : null}
              {attrs.kind === "xprofile" ? (
                <B title="Edit name, bio, location, account details and photo" active={editingCard} onClick={() => setEditingCard((v) => !v)}>
                  <Pencil className="size-4" />
                </B>
              ) : null}
              <B title={attrs.kind === "tweet" ? "Re-fetch the saved copy of this post" : "Re-fetch profile details"} onClick={refresh}>
                <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
              </B>
              <Sep />
            </>
          ) : null}
          {canFrame ? (
            <>
              <B
                title="Show as preview card"
                active={attrs.kind === "bookmark"}
                onClick={() => up({ kind: "bookmark" })}
              >
                <span className="px-1">Card</span>
              </B>
              <B
                title="Show the page itself"
                active={attrs.kind === "iframe" || attrs.kind === "video"}
                onClick={() => {
                  const info = detectEmbed(attrs.url);
                  if (info && info.kind !== "bookmark") {
                    up({ kind: info.kind, src: info.src, aspect: info.aspect, height: info.height });
                  } else {
                    up({ kind: "iframe", src: attrs.url, aspect: null, height: 600 });
                  }
                }}
              >
                <span className="px-1">Embed</span>
              </B>
              <Sep />
            </>
          ) : null}
          <B title="Fit to text" active={attrs.size === "medium"} onClick={() => up({ size: "medium" })}>
            <Minimize2 className="size-4" />
          </B>
          <B title="Wide" active={attrs.size === "wide"} onClick={() => up({ size: "wide" })}>
            <StretchHorizontal className="size-4" />
          </B>
          <B title="Full width" active={attrs.size === "full"} onClick={() => up({ size: "full" })}>
            <Maximize2 className="size-4" />
          </B>
          <Sep />
          <B title="Open link" onClick={() => window.open(attrs.url, "_blank", "noopener")}>
            <ExternalLink className="size-4" />
          </B>
          <B title="Remove" danger onClick={() => editor.chain().focus().deleteSelection().run()}>
            <Trash2 className="size-4" />
          </B>
        </div>
        {attrs.kind === "xprofile" && editingCard ? (
          <ProfileEditor key={attrs.handle ?? ""} attrs={attrs} onSave={(a) => { up(a); setEditingCard(false); }} />
        ) : null}
        </div>
      ) : (
        <div />
      )}
    </BubbleMenu>
  );
}

function ProfileEditor({ attrs, onSave }: { attrs: EmbedAttrs; onSave: (a: Partial<EmbedAttrs>) => void }) {
  const [name, setName] = useState(attrs.title ?? "");
  const [bio, setBio] = useState(attrs.description ?? "");
  const [avatar, setAvatar] = useState(attrs.image ?? "");
  const [location, setLocation] = useState(attrs.location ?? "");
  const [basedIn, setBasedIn] = useState(attrs.basedIn ?? "");
  const [connectedVia, setConnectedVia] = useState(attrs.connectedVia ?? "");
  const [proxy, setProxy] = useState(Boolean(attrs.proxy));
  const [lookup, setLookup] = useState<"idle" | "busy" | "none" | "nokey">("idle");
  const lookUpAbout = async () => {
    if (!attrs.handle) return;
    setLookup("busy");
    try {
      const res = await fetch(`/api/x-about/${attrs.handle}`);
      const j = (await res.json()) as { basedIn: string | null; connectedVia: string | null; available: boolean };
      if (!j.available) return setLookup("nokey");
      if (j.basedIn) setBasedIn(j.basedIn);
      if (j.connectedVia) setConnectedVia(j.connectedVia);
      setLookup(j.basedIn || j.connectedVia ? "idle" : "none");
    } catch {
      setLookup("none");
    }
  };
  return (
    <form
      className="menu-surface w-80 space-y-2 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ title: name.trim() || attrs.handle, description: bio.trim() || null, image: avatar.trim() || null, location: location.trim() || null, basedIn: basedIn.trim() || null, connectedVia: connectedVia.trim() || null, proxy });
      }}
    >
      <input className="input h-9" placeholder="Display name" value={name} onChange={(e) => setName(e.target.value)} />
      <textarea className="input h-20 resize-none py-2" placeholder="Bio" value={bio} onChange={(e) => setBio(e.target.value)} />
      <input className="input h-9" placeholder="Location (optional)" value={location} onChange={(e) => setLocation(e.target.value)} />
      <div className="flex items-center justify-between pt-1">
        <span className="text-[11px] font-medium uppercase tracking-wide text-stone-400">About this account</span>
        <button
          type="button"
          onClick={lookUpAbout}
          disabled={lookup === "busy" || !attrs.handle}
          className="text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:text-stone-400"
        >
          {lookup === "busy" ? "Looking up…" : "Look up on X"}
        </button>
      </div>
      {lookup === "nokey" ? (
        <p className="text-xs text-stone-500">Auto-fill needs a SORSA_API_KEY in Vercel. You can still type these in.</p>
      ) : lookup === "none" ? (
        <p className="text-xs text-stone-500">X didn&apos;t return these for this account.</p>
      ) : null}
      <input className="input h-9" placeholder="Based in, e.g. United States" value={basedIn} onChange={(e) => setBasedIn(e.target.value)} />
      <input className="input h-9" placeholder="Connected via, e.g. China Android App" value={connectedVia} onChange={(e) => setConnectedVia(e.target.value)} />
      <label className="flex cursor-pointer items-center justify-between gap-2 text-sm text-stone-600">
        <span>May use a VPN or proxy</span>
        <input type="checkbox" className="size-4 accent-amber-500" checked={proxy} onChange={(e) => setProxy(e.target.checked)} />
      </label>
      <input className="input h-9" placeholder="Photo URL (optional)" value={avatar} onChange={(e) => setAvatar(e.target.value)} />
      <button className="btn btn-primary h-9 w-full justify-center" type="submit">
        Update card
      </button>
    </form>
  );
}

/* ---------------------------------------------------------------- Date */

const SWATCH: Record<string, string> = {
  neutral: "bg-stone-300",
  blue: "bg-blue-500",
  green: "bg-green-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  purple: "bg-purple-500",
};

export function DateBubble({ editor }: { editor: Editor }) {
  const attrs = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      isNodeSelected(e, "dateChip") ? (e.getAttributes("dateChip") as DateAttrs) : null,
  });
  const up = (a: Partial<DateAttrs>) => editor.chain().updateDate(a).setNodeSelection(editor.state.selection.from).run();
  const withTime = attrs ? hasTime(attrs.value) : false;

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="dateBubble"
      shouldShow={({ editor: e }) => isNodeSelected(e, "dateChip")}
      options={{ placement: "bottom", offset: 8 }}
    >
      {attrs ? (
        <div className="menu-surface w-72 space-y-2.5 p-3">
          <input
            className="input h-9"
            type={withTime ? "datetime-local" : "date"}
            value={attrs.value}
            onChange={(e) => e.target.value && up({ value: e.target.value })}
          />
          <label className="flex cursor-pointer items-center justify-between text-sm text-stone-700">
            <span className="flex items-center gap-2">
              <Clock className="size-4 text-stone-400" /> Include time
            </span>
            <input
              type="checkbox"
              className="size-4 accent-indigo-600"
              checked={withTime}
              onChange={(e) =>
                up(
                  e.target.checked
                    ? { value: `${attrs.value.slice(0, 10)}T09:00`, tz: localTz() }
                    : { value: attrs.value.slice(0, 10) },
                )
              }
            />
          </label>
          {withTime ? (
            <p className="text-xs text-stone-400">
              Time zone: {attrs.tz}. Readers in other zones see their own time on hover.
            </p>
          ) : null}
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              {DATE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  title={c}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => up({ color: c })}
                  className={`size-5 rounded-full ${SWATCH[c]} ring-offset-2 transition ${attrs.color === c ? "ring-2 ring-indigo-400" : "hover:scale-110"}`}
                />
              ))}
            </div>
            <B title="Remove date" danger onClick={() => editor.chain().focus().deleteSelection().run()}>
              <Trash2 className="size-4" />
            </B>
          </div>
        </div>
      ) : (
        <div />
      )}
    </BubbleMenu>
  );
}

/* ---------------------------------------------------------------- Status */

export function StatusBubble({ editor }: { editor: Editor }) {
  const attrs = useEditorState({
    editor,
    selector: ({ editor: e }) => (isNodeSelected(e, "status") ? (e.getAttributes("status") as StatusAttrs) : null),
  });
  const up = (a: Partial<StatusAttrs>) =>
    editor.chain().updateStatus(a).setNodeSelection(editor.state.selection.from).run();

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="statusBubble"
      shouldShow={({ editor: e }) => isNodeSelected(e, "status")}
      options={{ placement: "bottom", offset: 8 }}
    >
      {attrs ? (
        <div className="menu-surface w-72 space-y-3 p-3">
          <input
            className="input h-9"
            placeholder="Status text"
            value={attrs.text}
            maxLength={40}
            onChange={(e) => up({ text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") {
                e.preventDefault();
                const after = editor.state.selection.to;
                editor.view.focus();
                editor.commands.setTextSelection(after);
              }
            }}
          />
          <div className="flex flex-wrap gap-1.5">
            {STATUS_PRESETS.map((p) => (
              <button
                key={p.text}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => up({ text: p.text, color: p.color })}
                className="status-lozenge cursor-pointer transition hover:brightness-95"
                data-color={p.color}
                data-variant={attrs.variant}
              >
                {p.text}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              {STATUS_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  title={c}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => up({ color: c })}
                  className={`status-swatch size-5 rounded-full ring-offset-2 transition ${attrs.color === c ? "ring-2 ring-indigo-400" : "hover:scale-110"}`}
                  data-color={c}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              <B title={attrs.variant === "solid" ? "Use soft colours" : "Use bold colours"} active={attrs.variant === "solid"} onClick={() => up({ variant: attrs.variant === "solid" ? "subtle" : "solid" })}>
                <span className="px-1 text-xs font-semibold">Bold</span>
              </B>
              <B title="Remove status" danger onClick={() => editor.chain().focus().deleteSelection().run()}>
                <Trash2 className="size-4" />
              </B>
            </div>
          </div>
        </div>
      ) : (
        <div />
      )}
    </BubbleMenu>
  );
}

/* ---------------------------------------------------------------- Table */

export function TableBubble({ editor }: { editor: Editor }) {
  const show = useEditorState({ editor, selector: ({ editor: e }) => e.isActive("table") });
  const c = () => editor.chain().focus();
  const [paint, setPaint] = useState(false);
  const [scope, setScope] = useState<ColorScope>("cell");
  const sortHere = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const ctx = tableContext(e);
      if (!ctx) return null;
      const { sortCol, sortDir } = ctx.node.attrs as { sortCol: number | null; sortDir: "asc" | "desc" | null };
      return sortCol === ctx.col && sortDir ? sortDir : null;
    },
  });
  const sortTitle =
    sortHere === "asc"
      ? "Default sort: ascending by this column (click for descending)"
      : sortHere === "desc"
        ? "Default sort: descending by this column (click to turn off)"
        : "Sort the table by this column by default";
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="tableBubble"
      style={{ zIndex: 35 }}
      shouldShow={({ editor: e, state }) =>
        e.isActive("table") && !(state.selection instanceof NodeSelection)
      }
      getReferencedVirtualElement={() => {
        // Anchor to the current row (spanning the table's width), so the bar
        // stays next to where you're editing in long tables.
        const { view, state } = editor;
        const $pos = state.selection.$from;
        let row: HTMLElement | null = null;
        for (let d = $pos.depth; d > 0; d--) {
          const name = $pos.node(d).type.name;
          if (name === "tableRow" && !row) row = view.nodeDOM($pos.before(d)) as HTMLElement | null;
          if (name === "table") {
            const table = view.nodeDOM($pos.before(d)) as HTMLElement | null;
            if (!table) return null;
            return {
              getBoundingClientRect: () => {
                const t = table.getBoundingClientRect();
                if (!row?.isConnected) return t;
                const r = row.getBoundingClientRect();
                return new DOMRect(t.left, r.top, t.width, r.height);
              },
            };
          }
        }
        return null;
      }}
      options={{ placement: "top", offset: 8, flip: { padding: { top: 128 } } }}
    >
      {show ? (
        <div className="flex flex-col items-start gap-1">
        <div className={bar}>
          <B title="Insert row above" onClick={() => c().addRowBefore().run()}>
            <ArrowUpToLine className="size-4" />
          </B>
          <B title="Insert row below" onClick={() => c().addRowAfter().run()}>
            <ArrowDownToLine className="size-4" />
          </B>
          <B title="Delete this row" danger onClick={() => c().deleteRow().run()}>
            <Trash2 className="size-3.5" /><span className="pl-1 pr-0.5 text-xs font-medium">Row</span>
          </B>
          <Sep />
          <B title="Insert column left" onClick={() => c().addColumnBefore().run()}>
            <ArrowLeftToLine className="size-4" />
          </B>
          <B title="Insert column right" onClick={() => c().addColumnAfter().run()}>
            <ArrowRightToLine className="size-4" />
          </B>
          <B title="Delete this column" danger onClick={() => c().deleteColumn().run()}>
            <Trash2 className="size-3.5" /><span className="pl-1 pr-0.5 text-xs font-medium">Column</span>
          </B>
          <Sep />
          <B title="Toggle header row" onClick={() => c().toggleHeaderRow().run()}>
            <PanelTop className="size-4" />
          </B>
          <B title="Merge cells" onClick={() => c().mergeCells().run()}>
            <Merge className="size-4" />
          </B>
          <B title="Split cell" onClick={() => c().splitCell().run()}>
            <Split className="size-4" />
          </B>
          <Sep />
          <B
            title={sortTitle}
            active={sortHere !== null}
            onClick={() => cycleDefaultSort(editor)}
          >
            {sortHere === "desc" ? <ArrowDownWideNarrow className="size-4" /> : sortHere === "asc" ? <ArrowUpNarrowWide className="size-4" /> : <ArrowUpDown className="size-4" />}
          </B>
          <B title="Background colour" active={paint} onClick={() => setPaint((v) => !v)}>
            <PaintBucket className="size-4" />
          </B>
          <Sep />
          <B title="Delete the whole table" danger onClick={() => c().deleteTable().run()}>
            <Trash2 className="size-3.5" /><span className="pl-1 pr-0.5 text-xs font-medium">Table</span>
          </B>
        </div>
        {paint ? (
          <div className="menu-surface flex items-center gap-2 p-2">
            <div className="flex rounded-lg bg-stone-100 p-0.5 text-xs font-medium">
              {(["cell", "row", "column"] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setScope(sc)}
                  title={`Colour this ${sc}`}
                  aria-pressed={scope === sc}
                  data-scope={sc}
                  className={`rounded-md px-2 py-1 capitalize transition ${scope === sc ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
                >
                  {sc}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {CELL_COLORS.map((col) => (
                <button
                  key={col.key}
                  type="button"
                  title={`${col.label} ${scope}`}
                  aria-label={`${col.label} ${scope}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => colorCells(editor, scope, col.key)}
                  className="size-5 rounded-full ring-1 ring-black/10 transition hover:scale-110"
                  style={{ background: col.swatch }}
                />
              ))}
              <button
                type="button"
                title={`Clear ${scope} colour`}
                aria-label={`Clear ${scope} colour`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => colorCells(editor, scope, null)}
                className="grid size-5 place-items-center rounded-full text-stone-400 ring-1 ring-black/10 transition hover:scale-110 hover:text-stone-600"
              >
                <Ban className="size-3.5" />
              </button>
            </div>
          </div>
        ) : null}
        </div>
      ) : (
        <div />
      )}
    </BubbleMenu>
  );
}

/* ---------------------------------------------------------------- Link */

export function LinkBubble({ editor }: { editor: Editor }) {
  const href = useEditorState({
    editor,
    selector: ({ editor: e }) => (e.isActive("link") ? (e.getAttributes("link").href as string) : null),
  });
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="linkBubble"
      shouldShow={({ editor: e, state }) =>
        e.isActive("link") && !(state.selection instanceof NodeSelection) && !e.isActive("table")
      }
      options={{ placement: "bottom", offset: 6 }}
    >
      {href ? (
        <div className={bar}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex max-w-64 items-center gap-1.5 truncate px-2 text-sm text-indigo-600 hover:underline"
          >
            <ExternalLink className="size-3.5 flex-none" />
            <span className="truncate">{href}</span>
          </a>
          <Sep />
          <B title="Edit link" onClick={() => openToolbarPanel("link")}>
            <Pencil className="size-4" />
          </B>
          <B title="Remove link" onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}>
            <Link2Off className="size-4" />
          </B>
        </div>
      ) : (
        <div />
      )}
    </BubbleMenu>
  );
}

/* ---------------------------------------------------------------- Callout */

export function CalloutBubble({ editor }: { editor: Editor }) {
  const variant = useEditorState({
    editor,
    selector: ({ editor: e }) => (e.isActive("callout") ? (e.getAttributes("callout").variant as string) : null),
  });
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="calloutBubble"
      shouldShow={({ editor: e, state }) =>
        e.isActive("callout") && state.selection.empty && !e.isActive("link") && !e.isActive("table")
      }
      getReferencedVirtualElement={() => {
        const { view, state } = editor;
        const $pos = state.selection.$from;
        for (let d = $pos.depth; d > 0; d--) {
          if ($pos.node(d).type.name === "callout") {
            const dom = view.nodeDOM($pos.before(d)) as HTMLElement | null;
            if (dom) return { getBoundingClientRect: () => dom.getBoundingClientRect() };
          }
        }
        return null;
      }}
      options={{ placement: "top-end", offset: 6 }}
    >
      {variant ? (
        <div className={bar}>
          {CALLOUT_VARIANTS.map((v) => (
            <B
              key={v.value}
              title={v.label}
              active={variant === v.value}
              onClick={() => editor.chain().focus().updateCallout(v.value).run()}
            >
              <span className="text-sm">{v.emoji}</span>
            </B>
          ))}
          <Sep />
          <B title="Remove panel" danger onClick={() => editor.chain().focus().lift("callout").run()}>
            <Trash2 className="size-4" />
          </B>
        </div>
      ) : (
        <div />
      )}
    </BubbleMenu>
  );
}

/* ---------------------------------------------------------------- Code */

const LANGS = [
  "auto",
  "bash",
  "css",
  "diff",
  "go",
  "java",
  "javascript",
  "json",
  "markdown",
  "python",
  "ruby",
  "rust",
  "sql",
  "typescript",
  "xml",
  "yaml",
];

export function CodeBubble({ editor }: { editor: Editor }) {
  const lang = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e.isActive("codeBlock") ? ((e.getAttributes("codeBlock").language as string | null) ?? "auto") : null,
  });
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="codeBubble"
      shouldShow={({ editor: e }) => e.isActive("codeBlock")}
      getReferencedVirtualElement={() => {
        const { view, state } = editor;
        const $pos = state.selection.$from;
        for (let d = $pos.depth; d > 0; d--) {
          if ($pos.node(d).type.name === "codeBlock") {
            const dom = view.nodeDOM($pos.before(d)) as HTMLElement | null;
            if (dom) return { getBoundingClientRect: () => dom.getBoundingClientRect() };
          }
        }
        return null;
      }}
      options={{ placement: "top-end", offset: 6 }}
    >
      {lang ? (
        <div className={bar}>
          <select
            className="h-8 rounded-md bg-transparent px-2 text-sm text-stone-700 outline-none"
            value={lang}
            onChange={(e) =>
              editor
                .chain()
                .focus()
                .updateAttributes("codeBlock", { language: e.target.value === "auto" ? null : e.target.value })
                .run()
            }
          >
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {l === "auto" ? "Auto-detect" : l}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div />
      )}
    </BubbleMenu>
  );
}
