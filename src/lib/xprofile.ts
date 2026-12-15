import "server-only";

export type XProfile = {
  handle: string;
  name: string;
  bio: string | null;
  location: string | null;
  /** X "About this account": country the account is based in. */
  basedIn: string | null;
  /** X "About this account": how it connects, e.g. "Australia App Store". */
  connectedVia: string | null;
  avatar: string | null;
  banner: string | null;
  verified: boolean;
  found: boolean;
};

type RawUser = {
  screen_name?: string;
  name?: string;
  description?: string;
  location?: string;
  profile_image_url_https?: string;
  profile_banner_url?: string;
  verified?: boolean;
  is_blue_verified?: boolean;
};

function findUser(node: unknown, handle: string, depth = 0): RawUser | null {
  if (!node || typeof node !== "object" || depth > 12) return null;
  const n = node as Record<string, unknown>;
  if (typeof n.screen_name === "string" && n.screen_name.toLowerCase() === handle.toLowerCase() && typeof n.name === "string") {
    return n as RawUser;
  }
  for (const v of Object.values(n)) {
    const hit = findUser(v, handle, depth + 1);
    if (hit) return hit;
  }
  return null;
}

export type XAbout = { basedIn: string | null; connectedVia: string | null; available: boolean };

/**
 * X's "About this account" details. X only shows these to signed-in users and
 * not in its public API, so this uses the Sorsa lookup API when SORSA_API_KEY
 * is set. Without a key it returns nothing and the fields stay hand-editable.
 */
export async function getXAbout(handle: string): Promise<XAbout> {
  const key = process.env.SORSA_API_KEY;
  const none: XAbout = { basedIn: null, connectedVia: null, available: Boolean(key) };
  if (!key) return none;
  try {
    const res = await fetch(`https://api.sorsa.io/v3/about?username=${encodeURIComponent(handle)}`, {
      signal: AbortSignal.timeout(8000),
      headers: { ApiKey: key, Accept: "application/json" },
    });
    if (!res.ok) return none;
    const j = (await res.json()) as { country?: string | null; source?: string | null };
    const clean = (v: string | null | undefined) => {
      const t = v?.trim();
      return t && t.toLowerCase() !== "unknown" ? t : null;
    };
    return { basedIn: clean(j.country), connectedVia: clean(j.source), available: true };
  } catch {
    return none;
  }
}

/**
 * Best-effort public profile lookup via X's embed (syndication) timeline.
 * X doesn't offer a free official API for this, so it can fail; the editor
 * then falls back to a card you can fill in by hand.
 */
export async function getXProfile(handle: string): Promise<XProfile> {
  const [profile, about] = await Promise.all([getXPublicProfile(handle), getXAbout(handle)]);
  return { ...profile, basedIn: about.basedIn, connectedVia: about.connectedVia };
}

async function getXPublicProfile(handle: string): Promise<XProfile> {
  const fallback: XProfile = {
    handle,
    name: handle,
    bio: null,
    location: null,
    basedIn: null,
    connectedVia: null,
    avatar: `https://unavatar.io/x/${handle}`,
    banner: null,
    verified: false,
    found: false,
  };
  try {
    const res = await fetch(
      `https://syndication.twitter.com/srv/timeline-profile/screen-name/${encodeURIComponent(handle)}`,
      {
        signal: AbortSignal.timeout(6000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; WikiEmbed/1.0)", Accept: "text/html" },
      },
    );
    if (!res.ok) return fallback;
    const html = await res.text();
    const json = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)?.[1];
    if (!json) return fallback;
    const user = findUser(JSON.parse(json), handle);
    if (!user) return fallback;
    return {
      handle: user.screen_name ?? handle,
      name: user.name ?? handle,
      bio: user.description || null,
      location: user.location?.trim() || null,
      basedIn: null,
      connectedVia: null,
      avatar: user.profile_image_url_https?.replace("_normal", "_400x400") ?? fallback.avatar,
      banner: user.profile_banner_url ? `${user.profile_banner_url}/1500x500` : null,
      verified: Boolean(user.verified || user.is_blue_verified),
      found: true,
    };
  } catch {
    return fallback;
  }
}
