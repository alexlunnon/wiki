import type { EmbedAttrs } from "@/editor/extensions/embed";

function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function Verified() {
  return (
    <svg viewBox="0 0 22 22" aria-label="Verified" className="size-[1.1em] flex-none text-sky-500" fill="currentColor">
      <path d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z" />
    </svg>
  );
}

function Pin() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="x-profile-pin" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function Globe() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="x-profile-pin" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z" />
    </svg>
  );
}

function Device() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="x-profile-pin" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="2" width="12" height="20" rx="2.5" />
      <path d="M11 18h2" />
    </svg>
  );
}

/** Location, "Based in" and "Connected via" as a wrapping row of small items. */
function ProfileMeta({ attrs, className }: { attrs: EmbedAttrs; className: string }) {
  const items = [
    attrs.location ? { icon: <Pin />, text: attrs.location, title: "Location" } : null,
    attrs.basedIn
      ? {
          icon: <Globe />,
          text: `Based in ${attrs.basedIn}`,
          title: attrs.proxy
            ? "Country or region may not be accurate: X says this account may have used a proxy, such as a VPN."
            : "Account based in",
          warn: Boolean(attrs.proxy),
        }
      : null,
    attrs.connectedVia ? { icon: <Device />, text: attrs.connectedVia, title: "Connected via" } : null,
  ].filter((x) => x !== null);
  if (!items.length) return null;
  return (
    <div className={className}>
      {items.map((it) => (
        <span key={it.title} className="x-meta-item" title={it.title}>
          {it.icon}
          <span>{it.text}</span>
          {"warn" in it && it.warn ? (
            <svg viewBox="0 0 24 24" className="x-proxy-flag" role="img" aria-label="May use a VPN or proxy" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          ) : null}
        </span>
      ))}
    </div>
  );
}

/** A small one-row author card: avatar, name, handle, location and a short bio. */
function CompactProfile({ attrs, interactive }: { attrs: EmbedAttrs; interactive: boolean }) {
  const handle = attrs.handle ?? "";
  const url = attrs.url || `https://x.com/${handle}`;
  const inner = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="xpc-avatar" src={attrs.image || `https://unavatar.io/x/${handle}`} alt="" referrerPolicy="no-referrer" />
      <div className="xpc-main">
        <div className="xpc-line">
          <span className="xpc-name">{attrs.title || handle}</span>
          {attrs.verified ? <Verified /> : null}
          <span className="xpc-handle">@{handle}</span>
        </div>
        <ProfileMeta attrs={attrs} className="xpc-location" />
        {attrs.description ? <p className="xpc-bio">{attrs.description}</p> : null}
      </div>
      <XLogo className="xpc-x" />
    </>
  );
  return interactive ? (
    <a className="x-profile-compact" href={url} target="_blank" rel="noopener noreferrer">
      {inner}
    </a>
  ) : (
    <div className="x-profile-compact">{inner}</div>
  );
}

/** A curated author card for an X account. */
export function XProfileCard({ attrs, interactive = true }: { attrs: EmbedAttrs; interactive?: boolean }) {
  if (attrs.display !== "full") return <CompactProfile attrs={attrs} interactive={interactive} />;
  const handle = attrs.handle ?? "";
  const url = attrs.url || `https://x.com/${handle}`;
  return (
    <div className="x-profile">
      <div className="x-profile-banner">
        {attrs.banner ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={attrs.banner} alt="" referrerPolicy="no-referrer" />
        ) : null}
      </div>
      <div className="x-profile-body">
        <div className="x-profile-top">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="x-profile-avatar" src={attrs.image || `https://unavatar.io/x/${handle}`} alt="" referrerPolicy="no-referrer" />
          {interactive ? (
            <a className="x-profile-follow" href={url} target="_blank" rel="noopener noreferrer">
              <XLogo className="size-3.5" /> View profile
            </a>
          ) : (
            <span className="x-profile-follow">
              <XLogo className="size-3.5" /> View profile
            </span>
          )}
        </div>
        <div className="x-profile-name">
          <span className="truncate">{attrs.title || handle}</span>
          {attrs.verified ? <Verified /> : null}
        </div>
        <div className="x-profile-handle">@{handle}</div>
        <ProfileMeta attrs={attrs} className="x-profile-location" />
        {attrs.description ? <p className="x-profile-bio">{attrs.description}</p> : null}
      </div>
    </div>
  );
}
