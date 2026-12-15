"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type Dir = "ascending" | "descending" | "none";

const MONTH = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/i;

/** Dates typed as text: ISO, day-first numeric (15/12/2026) or with a month name. */
function parseTextDate(s: string): number | null {
  if (!s || s.length > 40) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const t = Date.parse(s);
    return Number.isNaN(t) ? null : t;
  }
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:[ ,T]+(\d{1,2}):(\d{2})\s*(am|pm)?)?$/i);
  if (dmy) {
    const [, d, m, yy, hh, mm, ap] = dmy;
    const y = yy.length === 2 ? `20${yy}` : yy;
    let h = hh ? Number(hh) : 0;
    if (ap) h = (h % 12) + (ap.toLowerCase() === "pm" ? 12 : 0);
    const t = new Date(Number(y), Number(m) - 1, Number(d), h, mm ? Number(mm) : 0).getTime();
    return Number.isNaN(t) ? null : t;
  }
  if (MONTH.test(s) && /\d/.test(s)) {
    const t = Date.parse(s.replace(/·|,|\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/gi, " ").replace(/\s+/g, " ").trim());
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

/** A comparable value for a cell: date chips by their real date, then numbers, then text. */
function cellKey(cell: HTMLTableCellElement): { n: number | null; s: string } {
  const time = cell.querySelector("time[datetime]")?.getAttribute("datetime");
  if (time) {
    const t = Date.parse(time);
    if (!Number.isNaN(t)) return { n: t, s: time };
  }
  const s = (cell.textContent ?? "").trim();
  const num = s.replace(/[,\s$€£¥%]/g, "");
  if (num && /^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(num)) return { n: parseFloat(num), s };
  const t = parseTextDate(s);
  if (t !== null) return { n: t, s };
  return { n: null, s };
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const FUNNEL =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8.5V19l-4 2v-7.5z"/></svg>';

const cellText = (c: HTMLTableCellElement | undefined) => (c?.textContent ?? "").replace(/\s+/g, " ").trim();
const EMPTY = "(Empty)";

type ColFilter = { text: string; excluded: Set<string> };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/**
 * Click a header cell to sort the rows below it, or its funnel icon to filter
 * them. Both only change what's on screen; the saved page is untouched.
 */
export function SortableTable({
  enabled,
  defaultCol = null,
  defaultDir = null,
  children,
}: {
  enabled: boolean;
  defaultCol?: number | null;
  defaultDir?: "ascending" | "descending" | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const clearRef = useRef<() => void>(() => {});
  const [summary, setSummary] = useState<{ shown: number; total: number } | null>(null);

  useEffect(() => {
    const table = ref.current?.querySelector("table");
    const tbody = table?.tBodies[0];
    if (!enabled || !table || !tbody || tbody.rows.length < 3) return;
    const header = tbody.rows[0];
    const original = Array.from(tbody.rows).slice(1);
    // Merged cells make column positions ambiguous, so skip those tables.
    if (Array.from(table.querySelectorAll("td, th")).some((c) => (c as HTMLTableCellElement).colSpan > 1 || (c as HTMLTableCellElement).rowSpan > 1)) {
      return;
    }

    const ths = Array.from(header.cells);
    let active = defaultCol !== null && defaultDir && defaultCol < ths.length ? defaultCol : -1;
    let dir: Dir = active >= 0 && defaultDir ? defaultDir : "none";

    /* ---------------- Filtering ---------------- */
    const filters: ColFilter[] = ths.map(() => ({ text: "", excluded: new Set() }));
    const isActive = (f: ColFilter) => Boolean(f.text) || f.excluded.size > 0;
    const buttons: HTMLButtonElement[] = [];
    let pop: HTMLDivElement | null = null;
    let popCol = -1;

    const applyFilters = () => {
      let shown = 0;
      for (const r of original) {
        const ok = filters.every((f, i) => {
          if (!isActive(f)) return true;
          const t = cellText(r.cells[i]);
          if (f.excluded.has(t || EMPTY)) return false;
          return !f.text || t.toLowerCase().includes(f.text.toLowerCase());
        });
        r.hidden = !ok;
        if (ok) shown++;
      }
      buttons.forEach((b, i) => b.classList.toggle("active", isActive(filters[i])));
      setSummary(filters.some(isActive) ? { shown, total: original.length } : null);
    };

    const closePop = () => {
      pop?.remove();
      pop = null;
      popCol = -1;
      document.removeEventListener("mousedown", onOutside, true);
      document.removeEventListener("keydown", onEsc, true);
      window.removeEventListener("scroll", closePop, true);
    };
    const onOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (pop?.contains(t) || buttons.some((b) => b.contains(t))) return;
      closePop();
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePop();
    };

    const openPop = (col: number, anchor: HTMLElement) => {
      if (popCol === col) return closePop();
      closePop();
      popCol = col;
      const f = filters[col];
      const counts = new Map<string, number>();
      for (const r of original) {
        const v = cellText(r.cells[col]) || EMPTY;
        counts.set(v, (counts.get(v) ?? 0) + 1);
      }
      const values = Array.from(counts.keys()).sort((a, b) =>
        a === EMPTY ? 1 : b === EMPTY ? -1 : collator.compare(a, b),
      );

      pop = el("div", "table-filter-pop");
      pop.setAttribute("role", "dialog");
      const title = el("div", "tfp-title", `Filter ${cellText(ths[col]) || "column"}`);
      const input = el("input", "tfp-search");
      input.type = "search";
      input.placeholder = "Contains…";
      input.value = f.text;
      const list = el("div", "tfp-list");
      const boxes: { v: string; box: HTMLInputElement; row: HTMLLabelElement }[] = [];
      for (const v of values.slice(0, 200)) {
        const row = el("label", "tfp-item");
        const box = el("input");
        box.type = "checkbox";
        box.checked = !f.excluded.has(v);
        box.addEventListener("change", () => {
          if (box.checked) f.excluded.delete(v);
          else f.excluded.add(v);
          applyFilters();
        });
        const label = el("span", v === EMPTY ? "tfp-val tfp-empty" : "tfp-val", v);
        label.title = v;
        row.append(box, label, el("span", "tfp-count", String(counts.get(v))));
        list.append(row);
        boxes.push({ v, box, row });
      }
      const syncList = () => {
        const q = input.value.toLowerCase();
        for (const b of boxes) b.row.hidden = Boolean(q) && !(b.v === EMPTY ? "" : b.v).toLowerCase().includes(q);
      };
      input.addEventListener("input", () => {
        f.text = input.value.trim();
        syncList();
        applyFilters();
      });
      const foot = el("div", "tfp-foot");
      const all = el("button", "tfp-link", "Select all");
      all.type = "button";
      all.addEventListener("click", () => {
        f.excluded.clear();
        boxes.forEach((b) => (b.box.checked = true));
        applyFilters();
      });
      const none = el("button", "tfp-link", "Select none");
      none.type = "button";
      none.addEventListener("click", () => {
        values.forEach((v) => f.excluded.add(v));
        boxes.forEach((b) => (b.box.checked = false));
        applyFilters();
      });
      const reset = el("button", "tfp-link tfp-reset", "Clear");
      reset.type = "button";
      reset.addEventListener("click", () => {
        f.text = "";
        f.excluded.clear();
        input.value = "";
        boxes.forEach((b) => (b.box.checked = true));
        syncList();
        applyFilters();
      });
      foot.append(all, none, reset);
      pop.append(title, input, list, foot);
      document.body.append(pop);
      syncList();

      const r = anchor.getBoundingClientRect();
      const w = pop.offsetWidth;
      pop.style.left = `${Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8))}px`;
      pop.style.top = `${r.bottom + 6}px`;
      input.focus();
      document.addEventListener("mousedown", onOutside, true);
      document.addEventListener("keydown", onEsc, true);
      window.addEventListener("scroll", closePop, true);
    };

    clearRef.current = () => {
      filters.forEach((f) => {
        f.text = "";
        f.excluded.clear();
      });
      closePop();
      applyFilters();
    };

    const apply = () => {
      ths.forEach((th, i) => th.setAttribute("aria-sort", i === active ? dir : "none"));
      let rows = original;
      if (active >= 0 && dir !== "none") {
        const keyed = original.map((r, i) => ({ r, i, k: cellKey(r.cells[active]) }));
        keyed.sort((a, b) => {
          const ea = !a.k.s;
          const eb = !b.k.s;
          if (ea !== eb) return ea ? 1 : -1; // empty cells always last
          let c: number;
          if (a.k.n !== null && b.k.n !== null) c = a.k.n - b.k.n;
          else if (a.k.n !== null) c = -1;
          else if (b.k.n !== null) c = 1;
          else c = collator.compare(a.k.s, b.k.s);
          if (dir === "descending") c = -c;
          return c || a.i - b.i;
        });
        rows = keyed.map((x) => x.r);
      }
      for (const r of rows) tbody.appendChild(r);
    };

    const handlers = ths.map((th, i) => {
      const onClick = () => {
        if (active !== i) {
          active = i;
          dir = "ascending";
        } else {
          dir = dir === "ascending" ? "descending" : dir === "descending" ? "none" : "ascending";
        }
        apply();
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      };
      const btn = el("button", "th-filter");
      btn.type = "button";
      btn.title = "Filter this column";
      btn.setAttribute("aria-label", "Filter this column");
      btn.innerHTML = FUNNEL;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openPop(i, btn);
      });
      btn.addEventListener("keydown", (e) => e.stopPropagation());
      th.append(btn);
      buttons.push(btn);
      th.classList.add("sortable");
      th.tabIndex = 0;
      th.setAttribute("aria-sort", "none");
      th.title = "Sort by this column";
      th.addEventListener("click", onClick);
      th.addEventListener("keydown", onKey);
      return { th, onClick, onKey };
    });

    if (active >= 0) apply();

    return () => {
      closePop();
      buttons.forEach((b) => b.remove());
      setSummary(null);
      // Put rows back so React's view of the DOM stays accurate.
      for (const r of original) {
        r.hidden = false;
        tbody.appendChild(r);
      }
      for (const { th, onClick, onKey } of handlers) {
        th.classList.remove("sortable");
        th.removeAttribute("tabindex");
        th.removeAttribute("aria-sort");
        th.removeAttribute("title");
        th.removeEventListener("click", onClick);
        th.removeEventListener("keydown", onKey);
      }
    };
  }, [enabled, defaultCol, defaultDir]);

  return (
    <>
      <div ref={ref} className="table-wrap">
        {children}
      </div>
      {summary ? (
        <div className="table-filter-bar">
          <span>
            Showing {summary.shown} of {summary.total} rows
          </span>
          <button type="button" onClick={() => clearRef.current()}>
            Clear filters
          </button>
        </div>
      ) : null}
    </>
  );
}
