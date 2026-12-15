import type { EmbedAttrs } from "@/editor/extensions/embed";

export function FrameEmbed({ attrs }: { attrs: EmbedAttrs }) {
  const src = attrs.src || attrs.url;
  const style = attrs.height
    ? { height: `${attrs.height}px` }
    : { aspectRatio: attrs.aspect || "16/9" };
  return (
    <div className="frame-embed" data-kind={attrs.kind} style={style}>
      <iframe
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
