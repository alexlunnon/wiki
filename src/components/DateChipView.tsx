"use client";

import { useEffect, useState } from "react";
import {
  dateChipParts,
  formatDateChip,
  hasTime,
  toInstant,
  type DateAttrs,
} from "@/editor/extensions/date";

function relative(value: string, tz: string) {
  const target = toInstant(value, tz).getTime();
  const now = Date.now();
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (!hasTime(value)) {
    const today = new Date();
    const local = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 12);
    const days = Math.round((target - local) / 86_400_000);
    return rtf.format(days, "day");
  }
  const diff = target - now;
  const abs = Math.abs(diff);
  if (abs < 60_000) return "now";
  if (abs < 3_600_000) return rtf.format(Math.round(diff / 60_000), "minute");
  if (abs < 86_400_000) return rtf.format(Math.round(diff / 3_600_000), "hour");
  if (abs < 30 * 86_400_000) return rtf.format(Math.round(diff / 86_400_000), "day");
  if (abs < 365 * 86_400_000) return rtf.format(Math.round(diff / (30 * 86_400_000)), "month");
  return rtf.format(Math.round(diff / (365 * 86_400_000)), "year");
}

export function DateChipView({ value, tz, color }: DateAttrs) {
  const [rel, setRel] = useState<string | null>(null);
  const [local, setLocal] = useState<string | null>(null);

  useEffect(() => {
    if (!value) return;
    const update = () => {
      setRel(relative(value, tz));
      if (hasTime(value)) {
        const mine = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (mine && mine !== tz) setLocal(formatDateChip(value, mine));
      }
    };
    update();
    const t = setInterval(update, 60_000);
    return () => clearInterval(t);
  }, [value, tz]);

  const label = formatDateChip(value, tz);
  const parts = dateChipParts(value, tz);
  const title = [rel, local ? `Your time: ${local}` : null].filter(Boolean).join(" · ");

  return (
    <time
      className="date-chip"
      data-color={color}
      data-kind={hasTime(value) ? "datetime" : "date"}
      dateTime={hasTime(value) ? toInstant(value, tz).toISOString() : value}
      title={title || undefined}
    >
      {parts ? (
        <>
          <span className="date-chip-day">{parts.day}</span>
          <span className="date-chip-date">{parts.date}</span>
          {parts.time ? <span className="date-chip-time">{parts.time}</span> : null}
          {parts.zone ? <span className="date-chip-zone">{parts.zone}</span> : null}
        </>
      ) : (
        <span>{label}</span>
      )}
      {rel ? <span className="date-chip-rel">{rel}</span> : null}
    </time>
  );
}
