"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CalendarRange,
  LogOut,
  Map as MapIcon,
  Orbit,
  Plus,
  Sparkles,
  Settings2,
  Telescope,
} from "lucide-react";
import { ObservatoryProvider, useObservatory } from "./launch";
import { BrandMark } from "./brand-mark";
import { SoundToggle, ThemeToggle } from "./theme-toggle";
import { useSound } from "./sound-provider";
import { cn } from "@/lib/utils";
import type { ObservatoryData } from "@/lib/queries";

interface AppShellProps {
  username: string;
  observatory: ObservatoryData;
  children: ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  caption: string;
  key: string;
  icon: typeof Orbit;
  badge: number;
  tone: "brass" | "monthly";
}

const SPRING = { type: "spring" as const, stiffness: 520, damping: 38 };

export function AppShell({ username, observatory, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { play } = useSound();
  const [signingOut, setSigningOut] = useState(false);

  const navItems: NavItem[] = [
    {
      href: "/",
      label: "Orrery",
      caption: "Today's orbits",
      key: "o",
      icon: Orbit,
      badge: observatory.topicPending,
      tone: "brass",
    },
    {
      href: "/monthly",
      label: "Survey",
      caption: "Monthly chapters",
      key: "s",
      icon: Telescope,
      badge: observatory.monthlyPending,
      tone: "monthly",
    },
    {
      href: "/library",
      label: "Atlas",
      caption: "Study library",
      key: "a",
      icon: MapIcon,
      badge: 0,
      tone: "brass",
    },
    {
      href: "/schedule",
      label: "Star Chart",
      caption: "Forecast",
      key: "c",
      icon: CalendarRange,
      badge: 0,
      tone: "brass",
    },
    {
      href: "/settings",
      label: "Settings",
      caption: "Preferences",
      key: ",",
      icon: Settings2,
      badge: 0,
      tone: "brass",
    },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  useGoShortcuts(navItems, (href) => {
    play("select");
    router.push(href);
  });

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/auth/signout", { method: "POST" });
      router.push("/signin");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <ObservatoryProvider data={observatory}>
      <div className="relative min-h-screen text-ink md:flex">
        {/* ───────────── Desktop rail ───────────── */}
        <aside className="rail hidden md:sticky md:top-0 md:flex md:h-screen md:w-56 lg:w-60 md:overflow-y-auto md:shrink-0 md:flex-col md:border-r md:border-line">
          <Link href="/" className="group flex items-center gap-3 px-5 pt-6 pb-6">
            <BrandMark
              animated
              className="h-11 w-11 shrink-0 transition-transform duration-500 group-hover:scale-105"
            />
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
              <div className="truncate font-display text-[24px] leading-none font-medium tracking-tight text-ink">
                Cadence
              </div>
              <div className="atlas-label truncate !text-[9.5px]">Observatory</div>
            </div>
          </Link>

          <LaunchButton />

          <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onMouseEnter={() => play("tick")}
                  onClick={() => !active && play("select")}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors",
                    active ? "text-ink" : "text-ink-muted hover:text-ink",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="rail-active"
                      transition={SPRING}
                      className="panel absolute inset-0 rounded-xl"
                    />
                  )}
                  <span
                    className={cn(
                      "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition",
                      active
                        ? "border-brass-line bg-brass-soft text-brass"
                        : "border-transparent text-ink-subtle group-hover:border-line group-hover:text-ink",
                    )}
                  >
                    <Icon className="h-[17px] w-[17px]" strokeWidth={1.75} />
                  </span>
                  <span className="relative min-w-0 flex-1">
                    <span className="block text-sm leading-tight font-medium">{item.label}</span>
                    <span className="block truncate text-[11px] leading-tight text-ink-subtle">
                      {item.caption}
                    </span>
                  </span>
                  <span className="relative flex items-center">
                    {item.badge > 0 ? (
                      <Badge value={item.badge} tone={item.tone} />
                    ) : (
                      <kbd className="hidden rounded border border-line px-1 font-mono text-[10px] text-ink-subtle opacity-0 transition group-hover:opacity-100 lg:inline">
                        g {item.key}
                      </kbd>
                    )}
                  </span>
                </Link>
              );
            })}
          </nav>

          <RankCard />

          <div className="border-t border-line px-4 py-4">
            <div className="flex flex-col gap-3">
              <div className="flex w-full min-w-0 items-center gap-2.5">
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brass-line bg-brass-soft font-display text-sm font-medium text-brass uppercase">
                  {username.slice(0, 2)}
                  <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-paper bg-weekly" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{username}</p>
                  <p className="atlas-label !text-[9px] !tracking-[0.14em]">
                    {observatory.progress.rank.name}
                  </p>
                </div>
              </div>
              <div className="flex w-full shrink-0 items-center justify-between">
                <SoundToggle />
                <ThemeToggle />
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  title="Sign out"
                  aria-label="Sign out"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition hover:bg-card hover:text-ink disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* ───────────── Mobile header ───────────── */}
        <header className="rail sticky top-0 z-30 flex items-center justify-between border-b border-line px-4 py-2.5 md:hidden">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <BrandMark animated className="h-8 w-8 shrink-0" />
            <span className="truncate font-display text-xl leading-none font-medium tracking-tight text-ink">
              Cadence
            </span>
          </Link>
          <div className="flex items-center">
            <LaunchButton mobile />
            <SoundToggle />
            <ThemeToggle />
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label="Sign out"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition hover:bg-card hover:text-ink"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* ───────────── Main ───────────── */}
        <main className="relative min-w-0 flex-1 pb-28 md:pb-12">
          <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8 xl:px-11 lg:py-9">
            {children}
          </div>
        </main>

        {/* ───────────── Mobile dock ───────────── */}
        <nav
          aria-label="Mobile navigation"
          className="panel !bg-card fixed inset-x-3 bottom-3 z-30 flex items-center justify-around rounded-2xl px-1.5 py-1.5 md:hidden"
          style={{ paddingBottom: "max(0.375rem, env(safe-area-inset-bottom))" }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => !active && play("select")}
                className={cn(
                  "relative flex flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10.5px] font-medium transition-colors",
                  active ? "text-brass" : "text-ink-subtle",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="dock-active"
                    transition={SPRING}
                    className="absolute inset-0 rounded-xl border border-brass-line bg-brass-soft"
                  />
                )}
                <Icon className="relative h-[18px] w-[18px]" strokeWidth={1.75} />
                <span className="relative">{item.label}</span>
                {item.badge > 0 && (
                  <span className="absolute -top-0.5 right-[6%]">
                    <Badge value={item.badge} tone={item.tone} compact />
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </ObservatoryProvider>
  );
}

/* ───────────────────────────────────────────────────────────── */

function Badge({
  value,
  tone,
  compact = false,
}: {
  value: number;
  tone: "brass" | "monthly";
  compact?: boolean;
}) {
  const display = value > 99 ? "99+" : String(value);
  return (
    <span
      className={cn(
        "tabular-nums relative inline-flex overflow-hidden rounded-full font-mono font-medium",
        compact
          ? "min-w-[16px] justify-center px-1 text-[9.5px] leading-4"
          : "px-2 py-0.5 text-[11px] leading-none",
        tone === "monthly" ? "bg-monthly-solid text-white" : "bg-ink text-paper",
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={display}
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 10, opacity: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        >
          {display}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function LaunchButton({ mobile = false }: { mobile?: boolean }) {
  const { launch } = useObservatory();
  return (
    <button
      aria-label="Launch topic"
      title="Launch topic (N or ⌘K)"
      onClick={() => launch()}
      className={
        mobile
          ? "icon-btn !text-brass"
          : "btn mx-4 border-brass-line bg-card/80 shadow-xs hover:border-brass"
      }
    >
      <Plus size={17} />
      {!mobile && (
        <>
          <span className="flex-1 text-left">Launch topic</span>
          <kbd>N</kbd>
        </>
      )}
    </button>
  );
}

function RankCard() {
  const {
    progress: { lumen, rank, next, todayLumen },
  } = useObservatory();
  return (
    <Link
      href="/library#achievements"
      className="panel mx-4 mb-5 space-y-2.5 rounded-xl p-4 text-xs hover:border-brass-line"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="text-brass" size={15} />
        <span className="font-mono font-medium">{lumen}</span> lumen
        {todayLumen > 0 && <span className="ml-auto text-[11px] text-brass">+{todayLumen} today</span>}
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-line">
        <div
          className="h-full bg-brass-bright transition-all"
          style={{
            width: next ? ((lumen - rank.minimum) / (next.minimum - rank.minimum)) * 100 + "%" : "100%",
          }}
        />
      </div>
      <p className="text-[11px] text-ink-muted">
        {next ? next.minimum - lumen + " to " + next.name : "Highest rank reached"}
      </p>
    </Link>
  );
}

/** GitHub-style "g then key" navigation shortcuts. */
function useGoShortcuts(items: NavItem[], go: (href: string) => void) {
  const pendingRef = useRef<number | null>(null);
  const itemsRef = useRef(items);
  const goRef = useRef(go);
  itemsRef.current = items;
  goRef.current = go;

  useEffect(() => {
    const isTyping = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
    };

    const onKey = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        isTyping(e.target) ||
        document.querySelector("dialog[open]")
      )
        return;
      if (pendingRef.current !== null) {
        window.clearTimeout(pendingRef.current);
        pendingRef.current = null;
        const match = itemsRef.current.find((i) => i.key === e.key.toLowerCase());
        if (match) {
          e.preventDefault();
          goRef.current(match.href);
        }
        return;
      }
      if (e.key === "g") {
        pendingRef.current = window.setTimeout(() => {
          pendingRef.current = null;
        }, 900);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
