"use client";

import { useEffect, useState } from "react";
import type { TocItem } from "./RenderedContent";

/** "On this page" outline with scroll-spy, shown on very wide screens. */
export function Toc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px" },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [items]);

  if (items.length < 3) return null;
  const min = Math.min(...items.map((i) => i.level));

  return (
    <nav className="fixed right-8 top-28 hidden w-56 2xl:block" aria-label="On this page">
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-stone-400">On this page</p>
      <ul className="space-y-1 border-l border-stone-200">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              className={`-ml-px block border-l py-1 pr-2 text-[13px] leading-snug transition ${
                active === i.id
                  ? "border-indigo-500 font-medium text-indigo-600"
                  : "border-transparent text-stone-500 hover:border-stone-300 hover:text-stone-800"
              }`}
              style={{ paddingLeft: `${0.85 + (i.level - min) * 0.75}rem` }}
            >
              {i.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
