"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CalendarRange,
  LogOut,
  Map as MapIcon,
  Orbit,
  Plus,
  Sparkles,
  Settings,
  Telescope,
} from "lucide-react";
import { ObservatoryProvider, useObservatory } from "./launch";
import { BrandMark, Filigree } from "./brand-mark";
import { SoundToggle, ThemeToggle } from "./theme-toggle";
import { useSound } from "./sound-provider";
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
}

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
    },
    {
      href: "/monthly",
      label: "Survey",
      caption: "Monthly chapters",
      key: "s",
      icon: Telescope,
      badge: observatory.monthlyPending,
    },
    {
      href: "/library",
      label: "Atlas",
      caption: "Study library",
      key: "a",
      icon: MapIcon,
      badge: 0,
    },
    {
      href: "/schedule",
      label: "Star Chart",
      caption: "Forecast",
      key: "c",
      icon: CalendarRange,
      badge: 0,
    },
    {
      href: "/settings",
      label: "Settings",
      caption: "Preferences",
      key: ",",
      icon: Settings,
      badge: 0,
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
      <div className="observatory">
        <header className="game-hud">
          <RankBadge username={username} />
          {pathname !== "/" && (
            <Link href="/" className="hud-brand">
              Cadence
            </Link>
          )}
          <div className="game-tools">
            <SoundToggle />
            <ThemeToggle />
            <Link
              href="/settings"
              title="Settings (G ,)"
              aria-label="Settings"
              aria-current={isActive("/settings") ? "page" : undefined}
              onClick={() => play("select")}
            >
              <Settings />
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut />
            </button>
          </div>
        </header>

        {pathname === "/" ? (
          <main className="game-stage">{children}</main>
        ) : (
          <div className="station-window game-frame">
            <Filigree />
            <main className="station-scroll" key={pathname}>
              {children}
            </main>
          </div>
        )}

        <nav className="game-dock" aria-label="Primary navigation">
          {navItems
            .filter(({ href }) => href !== "/settings")
            .map((item, index) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onMouseEnter={() => play("tick")}
                  onClick={() => !active && play("select")}
                  title={`${item.caption} (G ${item.key.toUpperCase()})`}
                  style={{ gridColumn: index < 2 ? index + 1 : index + 2, gridRow: 1 }}
                >
                  <span>
                    <Icon strokeWidth={1.6} />
                    {item.badge > 0 && (
                      <b className="dock-count" key={item.badge}>
                        {item.badge > 99 ? "99+" : item.badge}
                      </b>
                    )}
                  </span>
                  {item.label}
                </Link>
              );
            })}
          <LaunchButton />
        </nav>
      </div>
    </ObservatoryProvider>
  );
}

function LaunchButton() {
  const { launch } = useObservatory();
  return (
    <button
      aria-label="Launch topic"
      title="Launch topic (N or ⌘K)"
      aria-keyshortcuts="N Control+k Meta+k"
      onClick={() => launch()}
      className="dock-launch"
    >
      <span>
        <Plus strokeWidth={2} />
      </span>
      Launch
    </button>
  );
}

function RankBadge({ username }: { username: string }) {
  const {
    progress: { lumen, rank, next, todayLumen },
  } = useObservatory();
  const progress = next ? (lumen - rank.minimum) / (next.minimum - rank.minimum) : 1;
  const nextRank = next ? `${next.minimum - lumen} to ${next.name}` : "Highest rank reached";
  return (
    <Link
      href="/library#achievements"
      className="rank-badge"
      title={`Achievements · +${todayLumen} lumen today · ${nextRank}`}
    >
      <BrandMark />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <strong className="truncate">{username}</strong>
          <span className="flex items-center gap-1">
            <Sparkles size={13} />
            {lumen}
            <span className="sr-only sm:not-sr-only"> lumen</span>
          </span>
        </div>
        <div className="rank-meter">
          <div style={{ width: progress * 100 + "%" }} />
        </div>
        <div className="rank-name">{rank.name}</div>
      </div>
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
