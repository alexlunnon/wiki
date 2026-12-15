import { mergeAttributes, Node } from "@tiptap/core";

export type CalloutVariant = "info" | "note" | "success" | "warning" | "danger";

export const CALLOUT_VARIANTS: { value: CalloutVariant; label: string; emoji: string }[] = [
  { value: "info", label: "Info", emoji: "ℹ️" },
  { value: "note", label: "Note", emoji: "📝" },
  { value: "success", label: "Success", emoji: "✅" },
  { value: "warning", label: "Warning", emoji: "⚠️" },
  { value: "danger", label: "Error", emoji: "⛔" },
];

const GH_ALERT: Record<CalloutVariant, string> = {
  info: "NOTE",
  note: "TIP",
  success: "TIP",
  warning: "WARNING",
  danger: "CAUTION",
};

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: {
      setCallout: (variant?: CalloutVariant) => ReturnType;
      toggleCallout: (variant?: CalloutVariant) => ReturnType;
      updateCallout: (variant: CalloutVariant) => ReturnType;
    };
  }
}

/** Confluence-style info / warning / success panels. */
export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      variant: {
        default: "info",
        parseHTML: (el) => el.getAttribute("data-variant") ?? "info",
        renderHTML: (attrs) => ({ "data-variant": attrs.variant }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div.callout" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { class: "callout" }),
      ["div", { class: "callout-body" }, 0],
    ];
  },

  addCommands() {
    return {
      setCallout:
        (variant = "info") =>
        ({ commands }) =>
          commands.wrapIn(this.name, { variant }),
      toggleCallout:
        (variant = "info") =>
        ({ commands }) =>
          commands.toggleWrap(this.name, { variant }),
      updateCallout:
        (variant) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { variant }),
    };
  },

  renderMarkdown(node, h) {
    const variant = (node.attrs?.variant ?? "info") as CalloutVariant;
    const body = h.renderChildren(node.content ?? [], "\n\n");
    const quoted = body
      .split("\n")
      .map((l) => (l ? `> ${l}` : ">"))
      .join("\n");
    return `> [!${GH_ALERT[variant]}]\n${quoted}`;
  },
});
