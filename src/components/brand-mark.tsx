import { useId } from "react";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  const uid = useId();
  const bgId = `${uid}-bg`;
  const glowId = `${uid}-glow`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("h-7 w-7 shrink-0", className)}
    >
      <defs>
        <linearGradient id={bgId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#272520" />
          <stop offset="100%" stopColor="#141310" />
        </linearGradient>
        <radialGradient id={glowId} cx="32" cy="32" r="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4C46B" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#F4C46B" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${glowId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke="#FAF8F4"
        strokeOpacity="0.12"
        strokeWidth="1.5"
      />

      <path
        d="M 46.14 46.14 A 20 20 0 1 1 46.14 17.86"
        stroke="#72C7AA"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path
        d="M 39.39 41.46 A 12 12 0 1 1 39.39 22.54"
        stroke="#E4886A"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="32" cy="32" r="4.4" fill="#F4C46B" />
      <circle cx="51.2" cy="32" r="3.2" fill="#9AA6F4" />
    </svg>
  );
}
