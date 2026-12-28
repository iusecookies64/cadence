"use client";

import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSound } from "./sound-provider";
import { useTheme } from "./theme-provider";

const iconMotion = {
  initial: { rotate: -90, scale: 0.4, opacity: 0 },
  animate: { rotate: 0, scale: 1, opacity: 1 },
  exit: { rotate: 90, scale: 0.4, opacity: 0 },
  transition: { type: "spring" as const, stiffness: 420, damping: 24 },
};

export function ThemeToggle({ className }: { className?: string }) {
  const { toggleTheme, resolvedTheme, mounted } = useTheme();
  const { play } = useSound();
  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => {
        play("toggle");
        toggleTheme();
      }}
      title={isDark ? "Switch to atlas (light)" : "Switch to night sky (dark)"}
      aria-label="Toggle light/dark theme"
      className={cn(
        "relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg text-ink-subtle transition hover:bg-card hover:text-ink",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={isDark ? "sun" : "moon"} {...iconMotion} className="flex">
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

export function SoundToggle({ className }: { className?: string }) {
  const { enabled, toggle } = useSound();

  return (
    <button
      type="button"
      onClick={toggle}
      title={enabled ? "Mute sounds" : "Enable sounds"}
      aria-label={enabled ? "Mute sounds" : "Enable sounds"}
      aria-pressed={enabled}
      className={cn(
        "relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg text-ink-subtle transition hover:bg-card hover:text-ink",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={enabled ? "on" : "off"} {...iconMotion} className="flex">
          {enabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
