"use client";

import { useEffect, useRef, useState } from "react";
import type { EmbedAttrs } from "@/editor/extensions/embed";

/** Embeds that tell the page how tall they are via postMessage. */
const SELF_SIZING: Record<string, string> = {
  Reddit: "https://embed.reddit.com",
};

export function FrameEmbed({ attrs }: { attrs: EmbedAttrs }) {
  const src = attrs.src || attrs.url;
  const ref = useRef<HTMLIFrameElement>(null);
  const [fitHeight, setFitHeight] = useState<number | null>(null);
  const origin = attrs.provider ? SELF_SIZING[attrs.provider] : undefined;

  useEffect(() => {
    if (!origin) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== ref.current?.contentWindow) return;
      let msg: unknown = e.data;
      if (typeof msg === "string") {
        try {
          msg = JSON.parse(msg);
        } catch {
          return;
        }
      }
      const m = msg as { type?: string; data?: unknown; height?: unknown };
      const h = Number(m?.type?.includes("resize") ? (m.data ?? m.height) : m?.height);
      if (Number.isFinite(h) && h > 50 && h < 5000) setFitHeight(Math.ceil(h));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [origin]);

  const height = fitHeight ?? attrs.height;
  const style = height ? { height: `${height}px` } : { aspectRatio: attrs.aspect || "16/9" };
  return (
    <div className="frame-embed" data-kind={attrs.kind} data-provider={attrs.provider ?? undefined} style={style}>
      <iframe
        ref={ref}
        src={src}
        title={attrs.title || attrs.provider || "Embedded content"}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation allow-forms"
      />
    </div>
  );
}
