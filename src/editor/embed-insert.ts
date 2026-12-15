import type { Editor } from "@tiptap/core";
import { detectEmbed } from "@/lib/embeds";
import type { EmbedAttrs } from "./extensions/embed";

/** Save a copy of the tweet (text, media, video) into the page. */
export async function fetchTweetSnapshot(id: string): Promise<Partial<EmbedAttrs>> {
  try {
    const res = await fetch(`/api/tweet/${id}`);
    if (!res.ok) return {};
    const { data } = await res.json();
    if (!data) return {};
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    return {
      data,
      stats: {
        postedAt: typeof data.created_at === "string" ? data.created_at : null,
        likes: num(data.favorite_count),
        replies: num(data.conversation_count ?? data.reply_count),
        reposts: num(data.retweet_count),
        capturedAt: new Date().toISOString(),
      },
      title: data.user?.name ? `${data.user.name} on X` : null,
      description: data.text ?? null,
      handle: data.user?.screen_name ?? null,
    };
  } catch {
    return {};
  }
}

export async function fetchProfile(handle: string): Promise<Partial<EmbedAttrs>> {
  const base: Partial<EmbedAttrs> = { handle, title: handle, url: `https://x.com/${handle}` };
  try {
    const res = await fetch(`/api/x-profile/${handle}`);
    if (!res.ok) return base;
    const p = await res.json();
    return {
      ...base,
      handle: p.handle ?? handle,
      title: p.name ?? handle,
      description: p.bio ?? null,
      image: p.avatar ?? null,
      banner: p.banner ?? null,
      location: p.location ?? null,
      basedIn: p.basedIn ?? null,
      connectedVia: p.connectedVia ?? null,
      verified: Boolean(p.verified),
    };
  } catch {
    return base;
  }
}

export async function buildEmbedAttrs(url: string): Promise<Partial<EmbedAttrs> & { url: string } | null> {
  const info = detectEmbed(url);
  if (!info) return null;
  const attrs: Partial<EmbedAttrs> & { url: string } = {
    url: url.trim(),
    kind: info.kind,
    provider: info.provider,
    src: info.src,
    tweetId: info.tweetId,
    aspect: info.aspect,
    height: info.height,
    handle: info.handle ?? null,
    size: "medium",
  };
  if (info.kind === "tweet" && info.tweetId) {
    Object.assign(attrs, await fetchTweetSnapshot(info.tweetId));
  }
  if (info.kind === "xprofile" && info.handle) {
    Object.assign(attrs, await fetchProfile(info.handle));
  }
  if (info.kind === "bookmark" || info.kind === "iframe" || info.kind === "video") {
    try {
      const res = await fetch(`/api/unfurl?url=${encodeURIComponent(url.trim())}`);
      if (res.ok) {
        const meta = await res.json();
        Object.assign(attrs, {
          title: meta.title ?? null,
          description: meta.description ?? null,
          image: meta.image ?? null,
          siteName: meta.siteName ?? null,
          favicon: meta.favicon ?? null,
        });
      }
    } catch {}
  }
  return attrs;
}

export async function insertEmbedFromUrl(editor: Editor, url: string, at?: number) {
  const attrs = await buildEmbedAttrs(url);
  if (!attrs) return false;
  const chain = editor.chain().focus();
  if (typeof at === "number") chain.insertContentAt(at, { type: "embed", attrs });
  else chain.insertEmbed(attrs);
  return chain.run();
}
