"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "./brand-mark";
import { ThemeToggle } from "./theme-toggle";

interface AuthFormProps {
  mode: "signin" | "signup";
}

const CADENCE_STEPS = [
  {
    code: "01",
    name: "Same-day",
    detail: "Revise fresh notes at the end of the day you learned them.",
    dot: "bg-day0",
  },
  {
    code: "02",
    name: "3-day queue",
    detail: "Topics enter strictly FIFO behind any pending revisions.",
    dot: "bg-day3",
  },
  {
    code: "03",
    name: "Sunday queue",
    detail: "Four completed Sunday passes until a topic is solidified.",
    dot: "bg-weekly",
  },
  {
    code: "04",
    name: "Monthly chapters",
    detail: "Completed chapters rotate 5 at a time on the Sunday nearest month-end.",
    dot: "bg-monthly",
  },
];

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignUp = mode === "signup";

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const detectedTz =
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : "UTC";

      const res = await fetch(isSignUp ? "/api/auth/signup" : "/api/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isSignUp ? { username, password, timezone: detectedTz } : { username, password },
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.08fr_1fr]">
      {/* Left editorial showcase */}
      <div className="hidden flex-col justify-between border-r border-line bg-linen px-12 py-12 lg:flex xl:px-16">
        <div className="flex items-center gap-3">
          <BrandMark className="h-10 w-10 shrink-0" />
          <div className="flex min-w-0 flex-col justify-center gap-1">
            <span className="truncate font-display text-[24px] leading-none font-medium tracking-tight text-ink">
              Cadence
            </span>
            <span className="truncate text-[11px] leading-none text-ink-subtle">
              Study &amp; revision
            </span>
          </div>
        </div>

        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-subtle">
              Spaced revision, minus the noise
            </p>
            <h1 className="font-display text-4xl font-normal leading-[1.12] tracking-tight text-ink xl:text-[2.75rem]">
              Log what you learned. Clear each queue at your own pace.
            </h1>
            <p className="text-sm leading-relaxed text-ink-muted">
              Nothing slips silently off your list. Every topic waits in FIFO order until you check
              it off, while finished chapters rotate monthly in small, steady batches.
            </p>
          </div>

          <ol className="space-y-4 border-t border-line-strong/70 pt-6">
            {CADENCE_STEPS.map((step) => (
              <li key={step.code} className="flex items-start gap-3.5">
                <span className="mt-1 flex items-center gap-2 font-mono text-[11px] text-ink-subtle">
                  <span className={`h-2 w-2 rounded-full ${step.dot}`} />
                  {step.code}
                </span>
                <div>
                  <div className="text-sm font-medium text-ink">{step.name}</div>
                  <p className="text-xs leading-relaxed text-ink-muted">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <p className="text-xs text-ink-subtle">
          Built for quiet daily recall — Postgres-backed and timezone-aware.
        </p>
      </div>

      {/* Right form column */}
      <div className="relative flex flex-col items-center justify-center px-5 py-12 sm:px-8">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle className="border border-line bg-card/80 shadow-xs hover:bg-card" />
        </div>
        <div className="w-full max-w-sm space-y-7">
          <div className="flex items-center gap-3 lg:hidden">
            <BrandMark className="h-10 w-10 shrink-0" />
            <div className="flex min-w-0 flex-col justify-center gap-1">
              <span className="truncate font-display text-[22px] leading-none font-medium tracking-tight text-ink">
                Cadence
              </span>
              <span className="truncate text-[11px] leading-none text-ink-subtle">
                Study &amp; revision
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-3xl font-normal tracking-tight text-ink">
              {isSignUp ? "Create your notebook" : "Welcome back"}
            </h2>
            <p className="text-sm text-ink-muted">
              {isSignUp
                ? "Pick a simple username and password to start tracking revisions."
                : "Sign in to check today’s queues and chapter rotation."}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-line bg-card p-6 shadow-xs"
          >
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-day3-line bg-day3-soft px-3.5 py-2.5 text-xs font-medium text-day3"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="username" className="block text-xs font-medium text-ink-muted">
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                minLength={isSignUp ? 3 : 1}
                maxLength={32}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="tushar"
                className="w-full rounded-xl border border-line-strong bg-paper/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle/70 transition focus:border-ink focus:bg-card focus:outline-none"
              />
              {isSignUp && (
                <p className="text-[11px] text-ink-subtle">
                  3–32 characters: letters, numbers, hyphens, or underscores.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-xs font-medium text-ink-muted">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={isSignUp ? "new-password" : "current-password"}
                required
                minLength={isSignUp ? 8 : 1}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignUp ? "At least 8 characters" : "Enter your password"}
                className="w-full rounded-xl border border-line-strong bg-paper/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle/70 transition focus:border-ink focus:bg-card focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-paper transition hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? isSignUp
                  ? "Creating account..."
                  : "Signing in..."
                : isSignUp
                  ? "Create account"
                  : "Sign in"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="text-center text-sm text-ink-muted">
            {isSignUp ? "Already have an account? " : "New to Cadence? "}
            <Link
              href={isSignUp ? "/signin" : "/signup"}
              className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition hover:decoration-ink"
            >
              {isSignUp ? "Sign in" : "Create one"}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
