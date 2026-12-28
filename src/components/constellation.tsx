import type { ChapterTopicMiniDTO } from "@/lib/queries";

export function Constellation({
  topics,
  locked = false,
}: {
  topics: ChapterTopicMiniDTO[];
  locked?: boolean;
}) {
  // Use a topic's stable id for its altitude. Sort from left to right by age.
  const stars = [...topics]
    .sort((a, b) => a.learnedDate.localeCompare(b.learnedDate) || a.id.localeCompare(b.id))
    .map((topic, i) => ({
      topic,
      x: topics.length === 1 ? 140 : 32 + (216 * i) / (topics.length - 1),
      y: topics.length === 1 ? 54 : 22 + (parseInt(topic.id.slice(0, 6), 16) % 64),
      brightness:
        topic.stage === "day0"
          ? 0.42
          : topic.stage === "day3"
            ? 0.56
            : topic.stage === "weekly"
              ? 0.65 + topic.weeklyCompletedCount * 0.08
              : 1,
    }));
  const solid = stars.filter((star) => star.topic.stage === "solidified");
  return (
    <svg viewBox="0 0 280 108" className="size-full" aria-hidden="true">
      <g fill="var(--star)">
        {Array.from({ length: 66 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 113) % 280}
            cy={(i * i * 17 + i * 4) % 108}
            r={i % 7 === 0 ? 1.1 : 0.65}
            opacity=".36"
          />
        ))}
      </g>
      <g stroke="currentColor" fill="none" opacity=".23" strokeWidth=".7">
        <circle cx="140" cy="54" r="43" strokeDasharray="1 4" />
        <path d="M8 54H272 M140 3V105" strokeDasharray="2 6" />
      </g>
      {!stars.length && (
        <g fill="none" stroke="currentColor" opacity=".65">
          <circle cx="140" cy="54" r="19" />
          <path d="M140 21 V87 M107 54 H173" />
        </g>
      )}
      <g stroke="currentColor" fill="none">
        <polyline
          points={stars.map((s) => [s.x, s.y].join(",")).join(" ")}
          opacity=".33"
          strokeDasharray="3 5"
        />
        <polyline
          key={solid.length}
          pathLength="1"
          className="constellation-lines"
          points={solid.map((s) => [s.x, s.y].join(",")).join(" ")}
          strokeWidth="1.1"
        />
      </g>
      {stars.map(({ topic, x, y, brightness }) => (
        <g
          key={topic.id}
          transform={`translate(${x},${y}) scale(${brightness})`}
          opacity={brightness}
          fill="currentColor"
        >
          <title>{topic.title}</title>
          <circle r="13" opacity=".1" />
          <circle r="8" opacity=".25" />
          <path d="M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10" />
          <circle r={locked ? 2.6 : 1.6} fill="var(--card)" />
        </g>
      ))}
    </svg>
  );
}
