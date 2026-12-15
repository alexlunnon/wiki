"use client";

import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { EmbeddedTweet, Tweet } from "react-tweet";
import type { Tweet as TweetData } from "react-tweet/api";
import { XProfileCard } from "@/components/embeds/XProfileCard";
import type { EmbedAttrs } from "./extensions/embed";
import { FrameEmbed } from "@/components/embeds/FrameEmbed";
import { TweetStats } from "@/components/embeds/TweetStats";
import { CompactTweet } from "@/components/embeds/CompactTweet";
import { LinkCard } from "@/components/embeds/LinkCard";

export function EmbedNodeView({ node, selected }: ReactNodeViewProps) {
  const attrs = node.attrs as EmbedAttrs;
  let body;
  if (attrs.kind === "tweet" && attrs.tweetId) {
    body = (
      <>
      <div className="tweet-embed" data-theme="light">
        {attrs.data && attrs.display !== "full" ? (
          <CompactTweet attrs={attrs} interactive={false} />
        ) : attrs.data ? (
          <EmbeddedTweet tweet={attrs.data as unknown as TweetData} />
        ) : (
          <Tweet id={attrs.tweetId} apiUrl={`/api/tweet/${attrs.tweetId}`} />
        )}
      </div>
        {attrs.stats ? <TweetStats stats={attrs.stats} /> : null}
      </>
    );
  } else if (attrs.kind === "xprofile") {
    body = <XProfileCard attrs={attrs} interactive={false} />;
  } else if (attrs.kind === "video" || attrs.kind === "iframe") {
    body = <FrameEmbed attrs={attrs} />;
  } else {
    body = <LinkCard attrs={attrs} interactive={false} />;
  }
  return (
    <NodeViewWrapper
      className="wiki-embed relative"
      data-kind={attrs.kind}
      data-size={attrs.size ?? "medium"}
      data-drag-handle
    >
      <div className={selected ? "rounded-2xl outline-3 outline-offset-4 outline-indigo-400" : ""}>
        {body}
      </div>
      {/* Lets a click select the block instead of interacting with the iframe */}
      <div className="absolute inset-0 cursor-pointer" />
    </NodeViewWrapper>
  );
}
