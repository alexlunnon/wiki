import { hostOf } from "@/lib/embeds";
import type { EmbedAttrs } from "@/editor/extensions/embed";

/** A rich bookmark card for any web page. */
export function LinkCard({ attrs, interactive = true }: { attrs: EmbedAttrs; interactive?: boolean }) {
  const host = attrs.siteName || hostOf(attrs.url);
  const inner = (
    <>
      <div className="link-card-text">
        <div className="link-card-title">{attrs.title || attrs.url}</div>
        {attrs.description ? <div className="link-card-desc">{attrs.description}</div> : null}
        <div className="link-card-site">
          {attrs.favicon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={attrs.favicon} alt="" width={16} height={16} referrerPolicy="no-referrer" />
          ) : null}
          <span>{host}</span>
        </div>
      </div>
      {attrs.image ? (
        <div className="link-card-image">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={attrs.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
        </div>
      ) : null}
    </>
  );
  return interactive ? (
    <a className="link-card" href={attrs.url} target="_blank" rel="noopener noreferrer">
      {inner}
    </a>
  ) : (
    <div className="link-card">{inner}</div>
  );
}
