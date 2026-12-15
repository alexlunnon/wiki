import { Suspense } from "react";
import { EmbeddedTweet, Tweet } from "react-tweet";
import type { Tweet as TweetData } from "react-tweet/api";
import type { EmbedAttrs } from "@/editor/extensions/embed";
import { FrameEmbed } from "./FrameEmbed";
import { TweetStats } from "@/components/embeds/TweetStats";
import { CompactTweet } from "@/components/embeds/CompactTweet";
import { LinkCard } from "./LinkCard";
import { TweetLink } from "./TweetLink";
import { XProfileCard } from "./XProfileCard";

/** Server-rendered embed for the page viewer. */
export function EmbedView({ attrs }: { attrs: EmbedAttrs }) {
  let body;
  if (attrs.kind === "tweet" && attrs.tweetId) {
    body = (
      <>
      <TweetLink url={attrs.url || `https://x.com/${attrs.handle || "i"}/status/${attrs.tweetId}`}>
        {attrs.data && attrs.display !== "full" ? (
          <CompactTweet attrs={attrs} />
        ) : attrs.data ? (
          <EmbeddedTweet tweet={attrs.data as unknown as TweetData} />
        ) : (
          <Suspense fallback={<LinkCard attrs={attrs} />}>
            <Tweet id={attrs.tweetId} />
          </Suspense>
        )}
      </TweetLink>
        {attrs.stats ? <TweetStats stats={attrs.stats} /> : null}
      </>
    );
  } else if (attrs.kind === "xprofile") {
    body = <XProfileCard attrs={attrs} />;
  } else if (attrs.kind === "video" || attrs.kind === "iframe") {
    body = <FrameEmbed attrs={JSON.parse(JSON.stringify(attrs)) as EmbedAttrs} />;
  } else {
    body = <LinkCard attrs={attrs} />;
  }
  return (
    <div className="wiki-embed" data-kind={attrs.kind} data-size={attrs.size ?? "medium"}>
      {body}
    </div>
  );
}
