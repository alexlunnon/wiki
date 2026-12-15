import { mergeAttributes, Node } from "@tiptap/core";

export type StatusColor = "grey" | "blue" | "green" | "amber" | "red" | "purple" | "teal";
export type StatusVariant = "subtle" | "solid";

export const STATUS_COLORS: StatusColor[] = ["grey", "blue", "green", "amber", "red", "purple", "teal"];

export const STATUS_PRESETS: { text: string; color: StatusColor }[] = [
  { text: "To do", color: "grey" },
  { text: "In progress", color: "blue" },
  { text: "In review", color: "purple" },
  { text: "Done", color: "green" },
  { text: "At risk", color: "amber" },
  { text: "Blocked", color: "red" },
];

export type StatusAttrs = { text: string; color: StatusColor; variant: StatusVariant };

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    statusLozenge: {
      insertStatus: (attrs?: Partial<StatusAttrs>) => ReturnType;
      updateStatus: (attrs: Partial<StatusAttrs>) => ReturnType;
    };
  }
}

/** An inline coloured status badge, e.g. IN PROGRESS. */
export const StatusLozenge = Node.create({
  name: "status",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      text: { default: "To do", parseHTML: (el) => el.textContent?.trim() || "To do" },
      color: { default: "grey", parseHTML: (el) => el.getAttribute("data-color") ?? "grey" },
      variant: { default: "subtle", parseHTML: (el) => el.getAttribute("data-variant") ?? "subtle" },
    };
  },

  parseHTML() {
    return [{ tag: "span.status-lozenge" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { text, color, variant } = node.attrs as StatusAttrs;
    return [
      "span",
      mergeAttributes(HTMLAttributes, { class: "status-lozenge", "data-color": color, "data-variant": variant }),
      text || "Status",
    ];
  },

  renderText({ node }) {
    return (node.attrs.text as string) || "";
  },

  renderMarkdown(node) {
    return `\`${String(node.attrs?.text ?? "").toUpperCase()}\``;
  },

  addCommands() {
    return {
      insertStatus:
        (attrs = {}) =>
        ({ chain, state }) => {
          const from = state.selection.from;
          return chain()
            .insertContent({ type: this.name, attrs: { text: "In progress", color: "blue", variant: "subtle", ...attrs } })
            .setNodeSelection(from)
            .run();
        },
      updateStatus:
        (attrs) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, attrs),
    };
  },
});
