import { useId } from "react";
import { cn } from "@/lib/utils";

export function BrandMark({ className, animated = false }: { className?: string; animated?: boolean }) {
  const uid = useId();
  const bgId = `${uid}-bg`;
  const glowId = `${uid}-glow`;
  const spin = (duration: string, reverse = false) =>
    animated
      ? {
          transformOrigin: "32px 32px",
          transformBox: "view-box" as const,
          animation: `orbit-spin ${duration} linear infinite${reverse ? " reverse" : ""}`,
        }
      : undefined;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("h-7 w-7 shrink-0", className)}
    >
      <defs>
        <linearGradient id={bgId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#23263a" />
          <stop offset="100%" stopColor="#0f111c" />
        </linearGradient>
        <radialGradient id={glowId} cx="32" cy="32" r="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4C46B" stopOpacity="0.22" />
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
        stroke="#E2B764"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />

      <g style={spin("28s", true)}>
        <path
          d="M 46.14 46.14 A 20 20 0 1 1 46.14 17.86"
          stroke="#72C7AA"
          strokeWidth="4.4"
          strokeLinecap="round"
        />
      </g>
      <g style={spin("18s")}>
        <path
          d="M 39.39 41.46 A 12 12 0 1 1 39.39 22.54"
          stroke="#E4886A"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      <circle
        cx="32"
        cy="32"
        r="4.4"
        fill="#F4C46B"
        className={animated ? "animate-pulse-glow" : undefined}
      />
      <g style={spin("9s")}>
        <circle cx="51.2" cy="32" r="3.2" fill="#9AA6F4" />
      </g>
    </svg>
  );
}
