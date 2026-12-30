import { useId } from "react";

/** The brass compass on the title screen and the player's rank medallion. */
export function BrandMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg className={className} viewBox="-64 -64 128 128" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.7" y2="1">
          <stop stopColor="#ffedaa" />
          <stop offset=".4" stopColor="#fff9cf" />
          <stop offset=".7" stopColor="#ffca65" />
          <stop offset="1" stopColor="#bb721e" />
        </linearGradient>
      </defs>
      <g stroke="#ecba5c">
        <circle r="40" strokeWidth="1.5" />
        <circle r="35" strokeDasharray="1.5 4" strokeWidth="3" />
        <circle r="27" opacity=".65" />
        <g className="animate-orbit">
          <ellipse rx="59" ry="20" transform="rotate(-22)" />
          <circle cx="54.7" cy="-22" r="3" fill="#fff0a7" />
          <circle cx="-54.7" cy="22" r="2" fill="#fff0a7" />
        </g>
      </g>
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={`rotate(${45 * i}) scale(1 ${i % 2 ? 0.54 : i % 4 ? 0.86 : 1})`}>
          <path d="M0 -64 8 -9 0 0 -8 -9Z" fill={`url(#${id})`} />
          <path d="M0 -64 8 -9 0 0Z" fill="#bd761c" opacity=".72" />
        </g>
      ))}
      <path d="M0 -19 4 -4 19 0 4 4 0 19 -4 4 -19 0 -4 -4Z" fill="#fffbe4" />
    </svg>
  );
}

export function Filigree() {
  return (
    <span className="filigree" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <svg key={i} viewBox="0 0 50 50" fill="none" stroke="currentColor">
          <path d="M1 48V16L16 1H48M7 44V25Q7 7 25 7H44M1 31Q1 1 31 1" />
          <path d="M2 2Q12 2 14 14Q2 12 2 2ZM1 14 14 1" />
          <path
            d="M17 10 19 16 25 18 19 20 17 26 15 20 9 18 15 16Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      ))}
    </span>
  );
}
