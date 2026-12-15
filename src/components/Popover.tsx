"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A minimal anchored popover that closes on outside click / Escape. */
export function Popover({
  open,
  onClose,
  trigger,
  children,
  align = "start",
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "end";
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <div ref={ref} className="relative">
      {trigger}
      {open ? (
        <div
          className={`menu-surface absolute top-full z-50 mt-1.5 ${align === "end" ? "right-0" : "left-0"} ${className}`}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
