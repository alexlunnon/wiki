import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export type Unfurled = {
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
};

function isPrivateAddress(ip: string) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::") return true;
    if (v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
    if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
    return false;
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

async function assertPublicHost(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Bad protocol");
  const addrs = await lookup(url.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) {
    throw new Error("Host not allowed");
  }
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();

function meta(html: string, keys: string[]) {
  for (const key of keys) {
    const re = new RegExp(
      `<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`,
      "i",
    );
    const tag = html.match(re)?.[0];
    const content = tag?.match(/content=["']([^"']*)["']/i)?.[1];
    if (content) return decode(content);
  }
  return null;
}

/** Fetch Open Graph metadata for a link card. */
export async function unfurl(raw: string): Promise<Unfurled> {
  let url = new URL(raw);
  let res: Response | null = null;
  for (let i = 0; i < 4; i++) {
    await assertPublicHost(url);
    res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; WikiLinkPreview/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      url = new URL(loc, url);
      continue;
    }
    break;
  }
  if (!res || !res.ok) throw new Error("Fetch failed");
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("html")) {
    return { title: url.pathname.split("/").pop() || url.hostname, description: null, image: type.startsWith("image/") ? url.toString() : null, siteName: url.hostname, favicon: null };
  }

  // Read at most ~512KB.
  const reader = res.body!.getReader();
  let html = "";
  const dec = new TextDecoder();
  while (html.length < 512_000) {
    const { done, value } = await reader.read();
    if (done) break;
    html += dec.decode(value, { stream: true });
    if (/<\/head>/i.test(html)) break;
  }
  reader.cancel().catch(() => {});

  const abs = (v: string | null) => {
    if (!v) return null;
    try {
      const u = new URL(v, url);
      return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
    } catch {
      return null;
    }
  };

  const iconHref = html
    .match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*>/i)?.[0]
    ?.match(/href=["']([^"']+)["']/i)?.[1];

  return {
    title:
      meta(html, ["og:title", "twitter:title"]) ??
      (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]
        ? decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)![1])
        : null),
    description: meta(html, ["og:description", "twitter:description", "description"]),
    image: abs(meta(html, ["og:image", "og:image:url", "twitter:image", "twitter:image:src"])),
    siteName: meta(html, ["og:site_name", "application-name"]),
    favicon: abs(iconHref ? decode(iconHref) : "/favicon.ico"),
  };
}
