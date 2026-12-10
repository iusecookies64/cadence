"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BookOpen,
  CalendarDays,
  Layers,
  LogOut,
  Repeat2,
  Settings,
} from "lucide-react";
import { BrandMark } from "./brand-mark";
import { ThemeToggle } from "./theme-toggle";
import { cn } from "@/lib/utils";
import type { SidebarCounts } from "@/lib/queries";

interface AppShellProps {
  username: string;
  counts: SidebarCounts;
  children: ReactNode;
}

export function AppShell({ username, counts, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const navItems = [
    {
      href: "/",
      label: "Queues",
      icon: Layers,
      badge: counts.topicPending,
      badgeTone: "bg-ink text-paper",
    },
    {
      href: "/monthly",
      label: "Monthly",
      icon: Repeat2,
      badge: counts.monthlyPending,
      badgeTone: "bg-monthly-solid text-white",
    },
    {
      href: "/library",
      label: "Library",
      icon: BookOpen,
      badge: 0,
      badgeTone: "",
    },
    {
      href: "/schedule",
      label: "Schedule",
      icon: CalendarDays,
      badge: 0,
      badgeTone: "",
    },
    {
      href: "/settings",
      label: "Settings",
      icon: Settings,
      badge: 0,
      badgeTone: "",
    },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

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
    <div className="min-h-screen bg-paper text-ink md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:border-r md:border-line md:bg-linen/80">
        <Link href="/" className="flex items-center gap-3 px-5 pt-6 pb-5">
          <BrandMark className="h-10 w-10 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
            <div className="truncate font-display text-[22px] leading-none font-medium tracking-tight text-ink">
              Cadence
            </div>
            <div className="truncate text-[11px] leading-none text-ink-subtle">
              Study &amp; revision
            </div>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition",
                  active
                    ? "bg-card text-ink shadow-xs ring-1 ring-line"
                    : "text-ink-muted hover:bg-card/60 hover:text-ink",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={cn("h-4 w-4", active ? "text-ink" : "text-ink-subtle")} />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span
                    className={cn(
                      "tabular-nums rounded-full px-2 py-0.5 font-mono text-[11px] font-medium leading-none",
                      item.badgeTone,
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-line px-4 py-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold uppercase text-paper">
                {username.slice(0, 2)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{username}</p>
                <p className="text-[11px] text-ink-subtle">Personal log</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <ThemeToggle />
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-lg p-2 text-ink-subtle transition hover:bg-card hover:text-ink disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-linen/95 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <BrandMark className="h-8 w-8 shrink-0" />
          <span className="truncate font-display text-xl leading-none font-medium tracking-tight text-ink">
            Cadence
          </span>
        </Link>
        <div className="flex items-center gap-1">
          <span className="mr-1 max-w-[120px] truncate text-xs text-ink-muted">{username}</span>
          <ThemeToggle className="p-1.5" />
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            className="rounded-lg p-1.5 text-ink-subtle transition hover:bg-card hover:text-ink"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-w-0 flex-1 pb-24 md:pb-12">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-line bg-card/95 px-2 py-2 backdrop-blur md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition",
                active ? "text-ink" : "text-ink-subtle",
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span
                  className={cn(
                    "tabular-nums absolute -top-0.5 right-0.5 min-w-[16px] rounded-full px-1 text-center font-mono text-[10px] leading-4",
                    item.badgeTone,
                  )}
                >
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
