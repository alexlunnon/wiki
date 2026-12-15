import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { TableMap } from "@tiptap/pm/tables";
import type { EditorView, NodeView, ViewMutationRecord } from "@tiptap/pm/view";

/**
 * Tables always fill their container. Column widths are stored in pixels (the
 * usual `colwidth` cell attr) but treated as proportions, so dragging a border
 * only moves space between the two columns it separates and the table never
 * grows past the page.
 */

const MIN_COL = 48;
const HANDLE_ZONE = 5;

export function columnWidths(table: PMNode): (number | null)[] {
  const cols: (number | null)[] = [];
  table.firstChild?.forEach((cell) => {
    const span = (cell.attrs.colspan as number) ?? 1;
    const cw = cell.attrs.colwidth as number[] | null;
    for (let i = 0; i < span; i++) cols.push(cw?.[i] ?? null);
  });
  return cols;
}

/** CSS widths for <col>: percentages when every column has a width, else px/auto. */
export function colStyles(widths: (number | null)[]): string[] {
  if (widths.length && widths.every((w) => w && w > 0)) {
    const total = widths.reduce<number>((s, w) => s + (w as number), 0);
    return widths.map((w) => `${(((w as number) / total) * 100).toFixed(4)}%`);
  }
  return widths.map((w) => (w ? `${w}px` : ""));
}

function applyCols(colgroup: HTMLElement, styles: string[]) {
  while (colgroup.children.length < styles.length) colgroup.appendChild(document.createElement("col"));
  while (colgroup.children.length > styles.length) colgroup.lastElementChild!.remove();
  styles.forEach((s, i) => {
    const col = colgroup.children[i] as HTMLElement;
    if (col.style.width !== s) col.style.width = s;
  });
}

export class FitTableView implements NodeView {
  node: PMNode;
  dom: HTMLDivElement;
  table: HTMLTableElement;
  colgroup: HTMLTableColElement;
  contentDOM: HTMLTableSectionElement;

  constructor(node: PMNode) {
    this.node = node;
    this.dom = document.createElement("div");
    this.dom.className = "tableWrapper";
    this.table = this.dom.appendChild(document.createElement("table"));
    this.table.style.width = "100%";
    this.colgroup = this.table.appendChild(document.createElement("colgroup"));
    applyCols(this.colgroup, colStyles(columnWidths(node)));
    this.contentDOM = this.table.appendChild(document.createElement("tbody"));
  }

  update(node: PMNode) {
    if (node.type !== this.node.type) return false;
    this.node = node;
    applyCols(this.colgroup, colStyles(columnWidths(node)));
    return true;
  }

  ignoreMutation(m: ViewMutationRecord) {
    const target = m.target as Node;
    return m.type !== "selection" && this.dom.contains(target) && !this.contentDOM.contains(target);
  }
}

type Boundary = { cell: HTMLTableCellElement; tableEl: HTMLTableElement; left: number };

/** Find the column boundary under the pointer, never the table's outer edges. */
function boundaryAt(view: EditorView, e: MouseEvent): Boundary | null {
  const cell = (e.target as HTMLElement | null)?.closest?.("td, th") as HTMLTableCellElement | null;
  if (!cell || !view.dom.contains(cell)) return null;
  const tableEl = cell.closest("table") as HTMLTableElement | null;
  if (!tableEl) return null;
  const r = cell.getBoundingClientRect();
  if (r.right - e.clientX <= HANDLE_ZONE && cell.nextElementSibling) return { cell, tableEl, left: r.right };
  if (e.clientX - r.left <= HANDLE_ZONE && cell.previousElementSibling) {
    const prev = cell.previousElementSibling as HTMLTableCellElement;
    return { cell: prev, tableEl, left: r.left };
  }
  return null;
}

function measure(tableEl: HTMLTableElement, count: number): number[] {
  const widths = new Array<number>(count).fill(0);
  const row = tableEl.rows[0];
  let col = 0;
  if (row) {
    for (const c of Array.from(row.cells)) {
      const span = c.colSpan || 1;
      const w = c.getBoundingClientRect().width / span;
      for (let i = 0; i < span && col < count; i++) widths[col++] = w;
    }
  }
  const fallback = tableEl.getBoundingClientRect().width / count;
  return widths.map((w) => (w > 0 ? w : fallback));
}

export const FitColumnResize = Extension.create({
  name: "fitColumnResize",

  addProseMirrorPlugins() {
    let handle: HTMLDivElement | null = null;
    let dragging = false;

    const showHandle = (b: Boundary | null) => {
      if (!b) {
        handle?.remove();
        handle = null;
        return;
      }
      if (!handle) {
        handle = document.createElement("div");
        handle.className = "col-resize-guide";
        document.body.appendChild(handle);
      }
      const t = b.tableEl.getBoundingClientRect();
      Object.assign(handle.style, {
        left: `${b.left - 1.5}px`,
        top: `${t.top}px`,
        height: `${t.height}px`,
      });
    };

    return [
      new Plugin({
        key: new PluginKey("fitColumnResize"),
        view: () => ({ destroy: () => showHandle(null) }),
        props: {
          handleDOMEvents: {
            mousemove(view, e) {
              if (dragging || !view.editable) return false;
              const b = boundaryAt(view, e);
              view.dom.classList.toggle("resize-cursor", Boolean(b));
              showHandle(b);
              return false;
            },
            mouseleave(view) {
              if (!dragging) {
                view.dom.classList.remove("resize-cursor");
                showHandle(null);
              }
              return false;
            },
            mousedown(view, e) {
              if (e.button !== 0 || !view.editable) return false;
              const b = boundaryAt(view, e);
              if (!b) return false;

              const inside = view.posAtDOM(b.cell, 0);
              const $pos = view.state.doc.resolve(inside);
              let d = $pos.depth;
              while (d > 0 && $pos.node(d).type.spec.tableRole !== "table") d--;
              if (d === 0) return false;
              const tableNode = $pos.node(d);
              const tableStart = $pos.start(d);
              let cd = $pos.depth;
              while (cd > d && !["cell", "header_cell"].includes($pos.node(cd).type.spec.tableRole)) cd--;
              const map = TableMap.get(tableNode);
              const cellOffset = $pos.before(cd) - tableStart;
              const rect = map.findCell(cellOffset);
              const leftCol = rect.right - 1;
              if (leftCol < 0 || leftCol >= map.width - 1) return false;

              e.preventDefault();
              dragging = true;
              const startX = e.clientX;
              const start = measure(b.tableEl, map.width);
              const total = start.reduce((s, w) => s + w, 0);
              const pair = start[leftCol] + start[leftCol + 1];
              const colgroup = b.tableEl.querySelector("colgroup") as HTMLElement | null;
              let widths = start.slice();

              const onMove = (ev: MouseEvent) => {
                const l = Math.min(Math.max(start[leftCol] + ev.clientX - startX, MIN_COL), pair - MIN_COL);
                widths = start.slice();
                widths[leftCol] = l;
                widths[leftCol + 1] = pair - l;
                if (colgroup) applyCols(colgroup, widths.map((w) => `${((w / total) * 100).toFixed(4)}%`));
                const t = b.tableEl.getBoundingClientRect();
                const x = t.left + widths.slice(0, leftCol + 1).reduce((s, w) => s + w, 0);
                if (handle) handle.style.left = `${x - 1.5}px`;
              };
              const onUp = () => {
                window.removeEventListener("mousemove", onMove);
                window.removeEventListener("mouseup", onUp);
                dragging = false;
                view.dom.classList.remove("resize-cursor");
                showHandle(null);

                const rounded = widths.map((w) => Math.max(1, Math.round(w)));
                const tr = view.state.tr;
                const table = view.state.doc.nodeAt(tableStart - 1);
                if (!table || table.type !== tableNode.type) return;
                const seen = new Set<number>();
                for (const pos of map.map) {
                  if (seen.has(pos)) continue;
                  seen.add(pos);
                  const cell = table.nodeAt(pos);
                  if (!cell) continue;
                  const r = map.findCell(pos);
                  const colwidth = rounded.slice(r.left, r.right);
                  const cur = cell.attrs.colwidth as number[] | null;
                  if (cur && cur.length === colwidth.length && cur.every((w, i) => w === colwidth[i])) continue;
                  tr.setNodeMarkup(tableStart + pos, null, { ...cell.attrs, colwidth });
                }
                if (tr.docChanged) view.dispatch(tr);
              };
              window.addEventListener("mousemove", onMove);
              window.addEventListener("mouseup", onUp);
              return true;
            },
          },
        },
      }),
    ];
  },
});
