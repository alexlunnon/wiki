export type EmbedKind = "tweet" | "xprofile" | "video" | "iframe" | "bookmark";

export type EmbedInfo = {
  kind: EmbedKind;
  provider: string;
  src: string | null;
  tweetId: string | null;
  aspect: string | null;
  height: number | null;
  handle?: string | null;
};

const X_RESERVED = new Set([
  "home", "explore", "search", "i", "settings", "notifications", "messages",
  "compose", "login", "logout", "signup", "tos", "privacy", "hashtag", "intent", "share",
]);

function safeUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

export function isHttpUrl(raw: string) {
  return safeUrl(raw) !== null;
}

/** Work out how a URL should be embedded. */
export function detectEmbed(raw: string): EmbedInfo | null {
  const u = safeUrl(raw);
  if (!u) return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  const base = { src: null, tweetId: null, aspect: null, height: null };

  // X / Twitter posts
  if (["twitter.com", "x.com", "mobile.twitter.com"].includes(host)) {
    const m = u.pathname.match(/\/status(?:es)?\/(\d+)/);
    if (m) return { ...base, kind: "tweet", provider: "X", tweetId: m[1] };
    const h = u.pathname.match(/^\/@?([A-Za-z0-9_]{1,15})\/?$/);
    if (h && !X_RESERVED.has(h[1].toLowerCase())) {
      return { ...base, kind: "xprofile", provider: "X", handle: h[1] };
    }
  }

  // YouTube
  if (host === "youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com") {
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (u.pathname === "/watch") id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/);
      id = m?.[1] ?? null;
    }
    if (id && /^[\w-]{6,20}$/.test(id)) {
      const start = u.searchParams.get("t")?.replace(/s$/, "");
      const q = start && /^\d+$/.test(start) ? `?start=${start}` : "";
      const isShort = u.pathname.startsWith("/shorts/");
      return {
        ...base,
        kind: "video",
        provider: "YouTube",
        src: `https://www.youtube-nocookie.com/embed/${id}${q}`,
        aspect: isShort ? "9/16" : "16/9",
      };
    }
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = u.pathname.match(/(\d{6,})/);
    if (m)
      return {
        ...base,
        kind: "video",
        provider: "Vimeo",
        src: `https://player.vimeo.com/video/${m[1]}`,
        aspect: "16/9",
      };
  }

  // Loom
  if (host === "loom.com") {
    const m = u.pathname.match(/\/(?:share|embed)\/([\w]+)/);
    if (m)
      return {
        ...base,
        kind: "video",
        provider: "Loom",
        src: `https://www.loom.com/embed/${m[1]}`,
        aspect: "16/9",
      };
  }

  // Spotify
  if (host === "open.spotify.com") {
    const m = u.pathname.match(/^\/(track|album|playlist|episode|show|artist)\/(\w+)/);
    if (m)
      return {
        ...base,
        kind: "iframe",
        provider: "Spotify",
        src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`,
        height: m[1] === "track" || m[1] === "episode" ? 152 : 380,
      };
  }

  // Figma
  if (host === "figma.com" && /^\/(file|design|proto|board)\//.test(u.pathname)) {
    return {
      ...base,
      kind: "iframe",
      provider: "Figma",
      src: `https://www.figma.com/embed?embed_host=wiki&url=${encodeURIComponent(u.toString())}`,
      aspect: "16/10",
    };
  }

  // CodePen
  if (host === "codepen.io") {
    const m = u.pathname.match(/^\/([\w-]+)\/(?:pen|embed)\/(\w+)/);
    if (m)
      return {
        ...base,
        kind: "iframe",
        provider: "CodePen",
        src: `https://codepen.io/${m[1]}/embed/${m[2]}?default-tab=result`,
        height: 420,
      };
  }

  // Reddit posts and comments (official embed, which resizes itself)
  if (["reddit.com", "old.reddit.com", "new.reddit.com", "np.reddit.com"].includes(host)) {
    const m = u.pathname.match(/^\/r\/([\w]+)\/comments\/(\w+)(?:\/([^/]*))?(?:\/(\w+))?/);
    if (m) {
      const [, sub, post, slug, comment] = m;
      const path = `/r/${sub}/comments/${post}/${slug || "_"}/${comment ? `${comment}/` : ""}`;
      const q = new URLSearchParams({ embed: "true", showmedia: "true", showmore: "false", depth: "1", theme: "light", ref_source: "embed", ref: "share", utm_source: "embedv2", utm_medium: "widgets" });
      return { ...base, kind: "iframe", provider: "Reddit", src: `https://embed.reddit.com${path}?${q}`, height: comment ? 260 : 520 };
    }
  }

  // Google Maps embed links
  if ((host === "google.com" || host === "maps.google.com") && u.pathname.startsWith("/maps/embed")) {
    return { ...base, kind: "iframe", provider: "Google Maps", src: u.toString(), aspect: "16/9" };
  }

  return { ...base, kind: "bookmark", provider: host };
}

export function hostOf(raw: string) {
  return safeUrl(raw)?.hostname.replace(/^www\./, "") ?? raw;
}
