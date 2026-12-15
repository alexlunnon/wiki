import { Table, TableCell, TableHeader } from "@tiptap/extension-table";
import { CellSelection, setCellAttr } from "@tiptap/pm/tables";
import type { Editor } from "@tiptap/core";

/** Soft background tints for table cells. Stored as a name so the palette can be tuned in CSS. */
export const CELL_COLORS = [
  { key: "grey", label: "Grey", swatch: "#e7e5e4" },
  { key: "red", label: "Red", swatch: "#fecaca" },
  { key: "orange", label: "Orange", swatch: "#fed7aa" },
  { key: "yellow", label: "Yellow", swatch: "#fef08a" },
  { key: "green", label: "Green", swatch: "#bbf7d0" },
  { key: "teal", label: "Teal", swatch: "#99f6e4" },
  { key: "blue", label: "Blue", swatch: "#bfdbfe" },
  { key: "purple", label: "Purple", swatch: "#e9d5ff" },
] as const;

export type CellColor = (typeof CELL_COLORS)[number]["key"];
const KEYS = new Set<string>(CELL_COLORS.map((c) => c.key));

const background = {
  background: {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => {
      const v = el.getAttribute("data-bg");
      return v && KEYS.has(v) ? v : null;
    },
    renderHTML: (attrs: { background?: string | null }) =>
      attrs.background ? { "data-bg": attrs.background } : {},
  },
};

export const ColoredTableCell = TableCell.extend({
  addAttributes() {
    return { ...this.parent?.(), ...background };
  },
});

export const ColoredTableHeader = TableHeader.extend({
  addAttributes() {
    return { ...this.parent?.(), ...background };
  },
});

export type ColorScope = "cell" | "row" | "column";

/**
 * Colour the selected cells, or the whole row or column the cursor is in.
 * Pass null to clear.
 */
export function colorCells(editor: Editor, scope: ColorScope, color: CellColor | null) {
  const { state, view } = editor;
  let sel = state.selection;
  if (scope !== "cell") {
    const $cell = cellAround(state.selection.$from);
    if (!$cell) return false;
    sel = scope === "row" ? CellSelection.rowSelection($cell) : CellSelection.colSelection($cell);
    view.dispatch(state.tr.setSelection(sel));
  }
  const ok = setCellAttr("background", color)(view.state, view.dispatch);
  view.focus();
  return ok;
}

function cellAround($pos: import("@tiptap/pm/model").ResolvedPos) {
  for (let d = $pos.depth; d > 0; d--) {
    const role = $pos.node(d).type.spec.tableRole;
    if (role === "cell" || role === "header_cell") return $pos.doc.resolve($pos.before(d));
  }
  return null;
}


export type TableSortDir = "asc" | "desc";

/** Table with an optional default sort (column index + direction) used in view mode. */
export const SortableTableNode = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      sortCol: {
        default: null,
        parseHTML: (el: HTMLElement) => {
          const v = el.getAttribute("data-sort-col");
          return v === null ? null : Number(v);
        },
        renderHTML: (a: { sortCol: number | null }) => (a.sortCol === null ? {} : { "data-sort-col": String(a.sortCol) }),
      },
      sortDir: {
        default: null,
        parseHTML: (el: HTMLElement) => {
          const v = el.getAttribute("data-sort-dir");
          return v === "asc" || v === "desc" ? v : null;
        },
        renderHTML: (a: { sortDir: TableSortDir | null }) => (a.sortDir ? { "data-sort-dir": a.sortDir } : {}),
      },
    };
  },
});

/** Where the cursor is: the table's position and node, and the cell's column index. */
export function tableContext(editor: Editor) {
  const $pos = editor.state.selection.$from;
  let col = -1;
  for (let d = $pos.depth; d > 0; d--) {
    const name = $pos.node(d).type.name;
    if (name === "tableRow" && col < 0) col = $pos.index(d);
    if (name === "table") return { pos: $pos.before(d), node: $pos.node(d), col };
  }
  return null;
}

/** Cycle the default sort for the cursor's column: off → ascending → descending → off. */
export function cycleDefaultSort(editor: Editor) {
  const ctx = tableContext(editor);
  if (!ctx || ctx.col < 0) return;
  const { sortCol, sortDir } = ctx.node.attrs as { sortCol: number | null; sortDir: TableSortDir | null };
  let next: { sortCol: number | null; sortDir: TableSortDir | null };
  if (sortCol !== ctx.col || !sortDir) next = { sortCol: ctx.col, sortDir: "asc" };
  else if (sortDir === "asc") next = { sortCol: ctx.col, sortDir: "desc" };
  else next = { sortCol: null, sortDir: null };
  editor.view.dispatch(editor.state.tr.setNodeMarkup(ctx.pos, undefined, { ...ctx.node.attrs, ...next }));
  editor.view.focus();
}
