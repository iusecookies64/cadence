import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={cn("h-7 w-7 shrink-0", className)}
    >
      <rect width="28" height="28" rx="8" fill="#1B1A17" />
      <circle cx="14" cy="14" r="8.25" stroke="#E5DFD3" strokeOpacity="0.35" strokeWidth="1.4" />
      <path
        d="M14 5.75A8.25 8.25 0 0 1 22.25 14"
        stroke="#7CC9AE"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="14" cy="14" r="4.5" stroke="#F4C77B" strokeWidth="1.5" />
      <circle cx="14" cy="14" r="1.6" fill="#FAF8F4" />
    </svg>
  );
}
