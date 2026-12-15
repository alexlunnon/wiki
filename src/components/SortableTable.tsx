"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Dir = "ascending" | "descending" | "none";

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
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const t = Date.parse(s);
    if (!Number.isNaN(t)) return { n: t, s };
  }
  return { n: null, s };
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/**
 * Click a header cell to sort the rows below it. Sorting only reorders the
 * rows on screen; the saved page is untouched.
 */
export function SortableTable({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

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
    let active = -1;
    let dir: Dir = "none";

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
      th.classList.add("sortable");
      th.tabIndex = 0;
      th.setAttribute("aria-sort", "none");
      th.title = "Sort by this column";
      th.addEventListener("click", onClick);
      th.addEventListener("keydown", onKey);
      return { th, onClick, onKey };
    });

    return () => {
      // Put rows back so React's view of the DOM stays accurate.
      for (const r of original) tbody.appendChild(r);
      for (const { th, onClick, onKey } of handlers) {
        th.classList.remove("sortable");
        th.removeAttribute("tabindex");
        th.removeAttribute("aria-sort");
        th.removeAttribute("title");
        th.removeEventListener("click", onClick);
        th.removeEventListener("keydown", onKey);
      }
    };
  }, [enabled]);

  return (
    <div ref={ref} className="table-wrap">
      {children}
    </div>
  );
}
