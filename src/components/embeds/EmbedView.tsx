import { Suspense } from "react";
import { EmbeddedTweet, Tweet } from "react-tweet";
import type { Tweet as TweetData } from "react-tweet/api";
import type { EmbedAttrs } from "@/editor/extensions/embed";
import { FrameEmbed } from "./FrameEmbed";
import { TweetStats } from "@/components/embeds/TweetStats";
import { CompactTweet } from "@/components/embeds/CompactTweet";
import { LinkCard } from "./LinkCard";
import { XProfileCard } from "./XProfileCard";

/** Server-rendered embed for the page viewer. */
export function EmbedView({ attrs }: { attrs: EmbedAttrs }) {
  let body;
  if (attrs.kind === "tweet" && attrs.tweetId) {
    body = (
      <>
      <div className="tweet-embed" data-theme="light">
        {attrs.data && attrs.display !== "full" ? (
          <CompactTweet attrs={attrs} />
        ) : attrs.data ? (
          <EmbeddedTweet tweet={attrs.data as unknown as TweetData} />
        ) : (
          <Suspense fallback={<LinkCard attrs={attrs} />}>
            <Tweet id={attrs.tweetId} />
          </Suspense>
        )}
      </div>
        {attrs.stats ? <TweetStats stats={attrs.stats} /> : null}
      </>
    );
  } else if (attrs.kind === "xprofile") {
    body = <XProfileCard attrs={attrs} />;
  } else if (attrs.kind === "video" || attrs.kind === "iframe") {
    body = <FrameEmbed attrs={attrs} />;
  } else {
    body = <LinkCard attrs={attrs} />;
  }
  return (
    <div className="wiki-embed" data-kind={attrs.kind} data-size={attrs.size ?? "medium"}>
      {body}
    </div>
  );
}
