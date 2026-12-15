import Image from "@tiptap/extension-image";
import { mergeAttributes } from "@tiptap/core";

export type ImageSize = "small" | "medium" | "wide" | "full";
export type ImageAlign = "left" | "center" | "right";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    wikiImage: {
      updateImage: (attrs: Partial<WikiImageAttrs>) => ReturnType;
    };
  }
}

export type WikiImageAttrs = {
  src: string;
  alt: string | null;
  caption: string | null;
  size: ImageSize;
  align: ImageAlign;
  rounded: boolean;
  shadow: boolean;
  border: boolean;
};

const boolAttr = (name: string, def: boolean) => ({
  default: def,
  parseHTML: (el: HTMLElement) => {
    const fig = el.closest("figure") ?? el;
    const v = fig.getAttribute(`data-${name}`);
    return v === null ? def : v === "true";
  },
  renderHTML: () => ({}),
});

export const WikiImage = Image.extend({
  name: "image",
  draggable: true,

  addOptions() {
    return { ...this.parent!(), inline: false, allowBase64: false };
  },

  addAttributes() {
    return {
      ...this.parent?.(),
      caption: {
        default: null,
        parseHTML: (el: HTMLElement) =>
          el.closest("figure")?.querySelector("figcaption")?.textContent ??
          el.getAttribute("title") ??
          null,
        renderHTML: () => ({}),
      },
      size: {
        default: "medium",
        parseHTML: (el: HTMLElement) =>
          (el.closest("figure") ?? el).getAttribute("data-size") ?? "medium",
        renderHTML: () => ({}),
      },
      align: {
        default: "center",
        parseHTML: (el: HTMLElement) =>
          (el.closest("figure") ?? el).getAttribute("data-align") ?? "center",
        renderHTML: () => ({}),
      },
      rounded: boolAttr("rounded", true),
      shadow: boolAttr("shadow", false),
      border: boolAttr("border", false),
    };
  },

  parseHTML() {
    return [{ tag: "figure.wiki-figure img" }, { tag: "img[src]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs as WikiImageAttrs;
    const img = [
      "img",
      mergeAttributes(HTMLAttributes, {
        loading: "lazy",
        draggable: "false",
      }),
    ];
    const figAttrs = {
      class: "wiki-figure",
      "data-size": a.size,
      "data-align": a.align,
      "data-rounded": String(a.rounded),
      "data-shadow": String(a.shadow),
      "data-border": String(a.border),
    };
    return a.caption
      ? ["figure", figAttrs, img, ["figcaption", {}, a.caption]]
      : ["figure", figAttrs, img];
  },

  addCommands() {
    return {
      ...this.parent?.(),
      updateImage:
        (attrs) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, attrs),
    };
  },

  renderMarkdown(node) {
    const a = (node.attrs ?? {}) as WikiImageAttrs;
    const title = a.caption ? ` "${a.caption.replace(/"/g, '\\"')}"` : "";
    return `![${a.alt ?? ""}](${a.src}${title})`;
  },
});
