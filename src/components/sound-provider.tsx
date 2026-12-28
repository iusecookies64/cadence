"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getSoundEngine, type SoundCue } from "@/lib/sound";

const STORAGE_KEY = "cadence_sound";

interface SoundContextValue {
  enabled: boolean;
  setEnabled: (next: boolean) => void;
  toggle: () => void;
  play: (cue: SoundCue) => void;
  combo: (step: number) => void;
}

const SoundContext = createContext<SoundContextValue>({
  enabled: false,
  setEnabled: () => {},
  toggle: () => {},
  play: () => {},
  combo: () => {},
});

export function SoundProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === "on") setEnabledState(true);
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
    } catch {
      // ignore
    }
    if (next) getSoundEngine().play("toggle");
  }, []);

  const toggle = useCallback(() => setEnabled(!enabled), [enabled, setEnabled]);

  const play = useCallback(
    (cue: SoundCue) => {
      if (enabled) getSoundEngine().play(cue);
    },
    [enabled],
  );

  const combo = useCallback(
    (step: number) => {
      if (enabled) getSoundEngine().combo(step);
    },
    [enabled],
  );

  const value = useMemo(
    () => ({ enabled, setEnabled, toggle, play, combo }),
    [enabled, setEnabled, toggle, play, combo],
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound() {
  return useContext(SoundContext);
}
