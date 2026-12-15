import type { EmbedAttrs } from "@/editor/extensions/embed";

type Media = {
  type: "photo" | "video" | "animated_gif";
  media_url_https: string;
  ext_alt_text?: string;
  original_info?: { width: number; height: number };
  video_info?: { variants: { bitrate?: number; content_type: string; url: string }[] };
};

type TweetLike = {
  id_str?: string;
  text?: string;
  display_text_range?: [number, number];
  entities?: { urls?: { url: string; display_url: string; expanded_url: string }[] };
  user?: { name?: string; screen_name?: string; profile_image_url_https?: string; verified?: boolean; is_blue_verified?: boolean };
  mediaDetails?: Media[];
};

function cleanText(t: TweetLike) {
  let text = t.text ?? "";
  if (t.display_text_range) {
    const chars = Array.from(text);
    text = chars.slice(t.display_text_range[0], t.display_text_range[1]).join("");
  }
  for (const u of t.entities?.urls ?? []) text = text.split(u.url).join(u.display_url);
  return text.replace(/\n{2,}/g, "\n").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}

function bestMp4(m: Media) {
  return (m.video_info?.variants ?? [])
    .filter((v) => v.content_type === "video/mp4")
    .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0))[0]?.url;
}

const XLogo = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="ct-x" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

/** A short, tidy version of a saved X post: author, a few lines of text and a media strip. */
export function CompactTweet({ attrs, interactive = true }: { attrs: EmbedAttrs; interactive?: boolean }) {
  const t = (attrs.data ?? {}) as TweetLike;
  const user = t.user ?? {};
  const handle = user.screen_name ?? attrs.handle ?? "";
  const url = attrs.url || `https://x.com/${handle}/status/${attrs.tweetId}`;
  const media = (t.mediaDetails ?? []).slice(0, 4);
  const text = cleanText(t);

  return (
    <div className="compact-tweet">
      <div className="ct-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ct-avatar" src={user.profile_image_url_https?.replace("_normal", "_bigger") ?? `https://unavatar.io/x/${handle}`} alt="" referrerPolicy="no-referrer" />
        <div className="ct-who">
          <span className="ct-name">{user.name ?? handle}</span>
          <span className="ct-handle">@{handle}</span>
        </div>
        {interactive ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="ct-open" aria-label="Open on X">
            <XLogo />
          </a>
        ) : (
          <span className="ct-open">
            <XLogo />
          </span>
        )}
      </div>
      {text ? <p className="ct-text">{text}</p> : null}
      {media.length ? (
        <div className="ct-media" data-count={media.length}>
          {media.map((m, i) =>
            m.type === "photo" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={`${m.media_url_https}?name=small`} alt={m.ext_alt_text ?? ""} loading="lazy" referrerPolicy="no-referrer" />
            ) : (
              <video
                key={i}
                src={bestMp4(m)}
                poster={m.media_url_https}
                controls={m.type === "video"}
                autoPlay={m.type === "animated_gif"}
                loop={m.type === "animated_gif"}
                muted={m.type === "animated_gif"}
                playsInline
                preload="none"
              />
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
