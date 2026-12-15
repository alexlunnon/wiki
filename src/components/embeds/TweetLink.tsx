"use client";

import type { ReactNode } from "react";

/** Makes a whole tweet card open the post on X, while its own links, buttons and videos keep working. */
export function TweetLink({ url, children }: { url: string; children: ReactNode }) {
  return (
    <div
      className="tweet-embed tweet-link"
      data-theme="light"
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest("a, button, video, input, [role=button]")) return;
        if (window.getSelection()?.toString()) return;
        window.open(url, "_blank", "noopener,noreferrer");
      }}
    >
      {children}
    </div>
  );
}
