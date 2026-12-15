import { mergeAttributes, Node } from "@tiptap/core";

export type DateColor = "neutral" | "blue" | "green" | "amber" | "red" | "purple";

export const DATE_COLORS: DateColor[] = [
  "neutral",
  "blue",
  "green",
  "amber",
  "red",
  "purple",
];

export type DateAttrs = {
  /** "YYYY-MM-DD" for a date, "YYYY-MM-DDTHH:mm" for a date and time. */
  value: string;
  /** The IANA timezone the author picked the time in. */
  tz: string;
  color: DateColor;
};

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    dateChip: {
      insertDate: (attrs?: Partial<DateAttrs>) => ReturnType;
      updateDate: (attrs: Partial<DateAttrs>) => ReturnType;
    };
  }
}

export function hasTime(value: string) {
  return value.includes("T");
}

export function todayValue(withTime = false, tz = localTz()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const d = `${get("year")}-${get("month")}-${get("day")}`;
  return withTime ? `${d}T${get("hour")}:${get("minute")}` : d;
}

export function localTz() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Convert a wall-clock time in `tz` to a real instant. */
export function toInstant(value: string, tz: string): Date {
  if (!hasTime(value)) return new Date(`${value}T12:00:00Z`);
  const asUtc = new Date(`${value}:00Z`);
  // Find the offset of tz at that moment and correct for it.
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const p = Object.fromEntries(
    fmt.formatToParts(asUtc).map((x) => [x.type, x.value]),
  );
  const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return new Date(asUtc.getTime() - (shown - asUtc.getTime()));
}

/** e.g. "Tue 15 Dec 2026" or "Tue 15 Dec 2026, 3:04 pm AEDT" */
export type DateChipParts = { day: string; date: string; time?: string; zone?: string };

/** The chip's pieces, e.g. { day: "Tue", date: "15 Dec 2026", time: "3:59 pm", zone: "AEDT" }. */
export function dateChipParts(value: string, tz: string): DateChipParts | null {
  if (!value) return null;
  try {
    const timed = hasTime(value);
    const at = timed ? toInstant(value, tz) : new Date(`${value}T12:00:00Z`);
    const zoneId = timed ? tz : "UTC";
    const get = (opts: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat("en-AU", { timeZone: zoneId, ...opts }).format(at);
    const parts: DateChipParts = {
      day: get({ weekday: "short" }),
      date: get({ day: "numeric", month: "short", year: "numeric" }),
    };
    if (timed) {
      parts.time = get({ hour: "numeric", minute: "2-digit" }).replace(/\s?([ap])\.?m\.?/i, " $1m").toLowerCase();
      parts.zone =
        new Intl.DateTimeFormat("en-AU", { timeZone: zoneId, timeZoneName: "short" })
          .formatToParts(at)
          .find((x) => x.type === "timeZoneName")?.value ?? undefined;
    }
    return parts;
  } catch {
    return null;
  }
}

function chipChildren(value: string, tz: string): (string | [string, Record<string, string>, string])[] {
  const p = dateChipParts(value, tz);
  if (!p) return [formatDateChip(value, tz)];
  const out: (string | [string, Record<string, string>, string])[] = [
    ["span", { class: "date-chip-day" }, p.day],
    ["span", { class: "date-chip-date" }, p.date],
  ];
  if (p.time) out.push(["span", { class: "date-chip-time" }, p.time]);
  if (p.zone) out.push(["span", { class: "date-chip-zone" }, p.zone]);
  return out;
}

export function formatDateChip(value: string, tz: string) {
  if (!value) return "Pick a date";
  try {
    if (!hasTime(value)) {
      return new Intl.DateTimeFormat("en-AU", {
        timeZone: "UTC",
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(`${value}T12:00:00Z`));
    }
    return new Intl.DateTimeFormat("en-AU", {
      timeZone: tz,
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(toInstant(value, tz));
  } catch {
    return value;
  }
}

/** An inline date or date-and-time "lozenge". */
export const DateChip = Node.create({
  name: "dateChip",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      value: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-value") ?? "",
      },
      tz: {
        default: "UTC",
        parseHTML: (el) => el.getAttribute("data-tz") ?? "UTC",
      },
      color: {
        default: "neutral",
        parseHTML: (el) => el.getAttribute("data-color") ?? "neutral",
      },
    };
  },

  parseHTML() {
    return [{ tag: "time.date-chip" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { value, tz, color } = node.attrs as DateAttrs;
    let iso = value;
    try {
      iso = toInstant(value, tz).toISOString();
      if (!hasTime(value)) iso = value;
    } catch {}
    return [
      "time",
      mergeAttributes(HTMLAttributes, {
        class: "date-chip",
        datetime: iso,
        "data-value": value,
        "data-tz": tz,
        "data-color": color,
        "data-kind": hasTime(value) ? "datetime" : "date",
      }),
      ...chipChildren(value, tz),
    ];
  },

  renderText({ node }) {
    return formatDateChip(node.attrs.value, node.attrs.tz);
  },

  renderMarkdown(node) {
    return formatDateChip(node.attrs?.value ?? "", node.attrs?.tz ?? "UTC");
  },

  addCommands() {
    return {
      insertDate:
        (attrs = {}) =>
        ({ commands }) => {
          const tz = attrs.tz ?? localTz();
          return commands.insertContent([
            {
              type: this.name,
              attrs: {
                value: attrs.value ?? todayValue(false, tz),
                tz,
                color: attrs.color ?? "neutral",
              },
            },
            { type: "text", text: " " },
          ]);
        },
      updateDate:
        (attrs) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, attrs),
    };
  },
});
