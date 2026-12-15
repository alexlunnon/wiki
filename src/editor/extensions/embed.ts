import { mergeAttributes, Node } from "@tiptap/core";
import type { EmbedKind } from "@/lib/embeds";

export type EmbedSize = "medium" | "wide" | "full";

export type EmbedAttrs = {
  url: string;
  kind: EmbedKind;
  provider: string | null;
  src: string | null;
  tweetId: string | null;
  aspect: string | null;
  height: number | null;
  size: EmbedSize;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
  /** X handle for author cards. */
  handle: string | null;
  banner: string | null;
  /** Author location shown on X profile cards. */
  location: string | null;
  /** From X's "About this account": the country the account is based in. */
  basedIn: string | null;
  /** From X's "About this account": how the account connects, e.g. "Australia App Store". */
  connectedVia: string | null;
  /** X flags the country as possibly inaccurate (VPN or proxy). */
  proxy: boolean | null;
  verified: boolean | null;
  /** Saved copy of a tweet, so curated posts keep rendering even if X changes. */
  data: Record<string, unknown> | null;
  /** Post date and engagement numbers captured when the post was inserted. */
  stats: TweetStats | null;
  /** How a saved X post or author card is shown: a short card, or the full layout. */
  display: "compact" | "full" | null;
};

export type TweetStats = {
  postedAt: string | null;
  likes: number | null;
  replies: number | null;
  reposts: number | null;
  capturedAt: string;
};

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    embed: {
      insertEmbed: (attrs: Partial<EmbedAttrs> & { url: string }) => ReturnType;
      updateEmbed: (attrs: Partial<EmbedAttrs>) => ReturnType;
    };
  }
}

const ATTRS: (keyof EmbedAttrs)[] = [
  "url",
  "kind",
  "provider",
  "src",
  "tweetId",
  "aspect",
  "height",
  "size",
  "title",
  "description",
  "image",
  "siteName",
  "favicon",
  "handle",
  "banner",
  "location",
  "basedIn",
  "connectedVia",
  "proxy",
  "verified",
  "display",
];

/** Tweets, videos, iframes and link cards. */
export const Embed = Node.create({
  name: "embed",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    const out: Record<string, { default: unknown; parseHTML: (el: HTMLElement) => unknown; renderHTML: () => object }> = {};
    for (const a of ATTRS) {
      out[a] = {
        default: a === "kind" ? "bookmark" : a === "size" ? "medium" : null,
        parseHTML: (el) => {
          const v = el.getAttribute(`data-${a.toLowerCase()}`);
          if (a === "height") return v ? Number(v) : null;
          return v;
        },
        renderHTML: () => ({}),
      };
    }
    out.proxy = {
      default: null,
      parseHTML: (el) => el.getAttribute("data-proxy") === "true",
      renderHTML: () => ({}),
    };
    out.verified = {
      default: null,
      parseHTML: (el) => el.getAttribute("data-verified") === "true",
      renderHTML: () => ({}),
    };
    // Too big for the DOM; lives in the JSON document only.
    out.data = { default: null, parseHTML: () => null, renderHTML: () => ({}) };
    out.stats = { default: null, parseHTML: () => null, renderHTML: () => ({}) };
    return out;
  },

  parseHTML() {
    return [{ tag: "div.wiki-embed" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs as EmbedAttrs;
    const data: Record<string, string> = {};
    for (const k of ATTRS) {
      const v = a[k];
      if (v !== null && v !== undefined) data[`data-${k.toLowerCase()}`] = String(v);
    }
    return [
      "div",
      mergeAttributes(HTMLAttributes, data, { class: "wiki-embed" }),
      ["a", { href: a.url, target: "_blank", rel: "noopener noreferrer" }, a.title || a.url],
    ];
  },

  renderMarkdown(node) {
    const a = node.attrs as EmbedAttrs;
    return `[${a.title || a.url}](${a.url})`;
  },

  addCommands() {
    return {
      insertEmbed:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
      updateEmbed:
        (attrs) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, attrs),
    };
  },
});
