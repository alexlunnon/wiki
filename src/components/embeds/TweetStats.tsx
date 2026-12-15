import type { TweetStats as Stats } from "@/editor/extensions/embed";
import { LocalTime } from "./LocalTime";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number | null; label: string }) {
  if (value === null) return null;
  return (
    <span className="tweet-stat" title={`${value.toLocaleString("en")} ${label}`}>
      {icon}
      <strong>{compact.format(value)}</strong>
      <span>{label}</span>
    </span>
  );
}

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

/** Posted time and engagement, as captured when the post was added. */
export function TweetStats({ stats }: { stats: Stats }) {
  return (
    <div className="tweet-stats">
      {stats.postedAt ? (
        <span className="tweet-stat">
          {svg("M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z")}
          <LocalTime iso={stats.postedAt} />
        </span>
      ) : null}
      <Stat icon={svg("M7.9 20A9 9 0 1 0 4 16.1L2 22Z")} value={stats.replies} label="replies" />
      <Stat icon={svg("m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3")} value={stats.reposts} label="reposts" />
      <Stat
        icon={svg("M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z")}
        value={stats.likes}
        label="likes"
      />
      <span className="tweet-stats-asof">
        as of <LocalTime iso={stats.capturedAt} dateOnly />
      </span>
    </div>
  );
}
