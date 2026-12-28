"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SkyPlate, StarPattern } from "./sky-plate";
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { BrandMark } from "./brand-mark";
import { ThemeToggle } from "./theme-toggle";

interface AuthFormProps {
  mode: "signin" | "signup";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [visible, setVisible] = useState(false);
  const isSignUp = mode === "signup";

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const detectedTz =
        typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";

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
    <main className="auth-sky relative isolate flex min-h-svh flex-col overflow-hidden">
      <StarPattern />
      <header className="relative z-10 flex items-center justify-between px-[5vw] py-5 sm:py-8">
        <div className="flex items-center gap-3">
          <BrandMark animated className="size-10 sm:size-12" />
          <span className="font-display mt-1 text-3xl font-medium tracking-tight sm:text-[34px]">
            Cadence
          </span>
        </div>
        <ThemeToggle className="size-10 rounded-full border border-line-strong bg-card/70 text-ink shadow-xs" />
      </header>
      <div className="auth-main relative mx-auto grid w-full max-w-[1540px] flex-1 items-center justify-items-center gap-6 px-[5vw] pb-14 lg:grid-cols-[1.36fr_1fr] lg:pb-[7vh]">
        <figure className="auth-plate relative aspect-square w-full">
          <div className="absolute inset-[-30%] rounded-full border border-brass/15" />
          <div className="absolute inset-[-13%] rounded-full border border-dashed border-brass/25" />
          <SkyPlate decorative />
        </figure>
        <div className="auth-card animate-fade-up relative w-full max-w-[430px] rounded-[26px] border border-line-strong bg-card/90 px-6 py-9 shadow-panel backdrop-blur-xl sm:px-10 sm:py-11">
          <div className="mb-7 text-center">
            <div
              aria-hidden="true"
              className="mb-5 flex items-center justify-center gap-3 text-2xl leading-none text-brass"
            >
              <div className="h-px w-14 bg-gradient-to-r from-transparent to-brass/65" />✦
              <div className="h-px w-14 bg-gradient-to-l from-transparent to-brass/65" />
            </div>
            <h1 className="font-display text-[38px] leading-tight tracking-tight sm:text-[42px]">
              {isSignUp ? "Create an account" : "Welcome back"}
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              {isSignUp
                ? "Start a daily rhythm of spaced revision."
                : "Sign in to continue your study rhythm."}
            </p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-day3-line bg-day3-soft px-3.5 py-2.5 text-xs font-medium text-day3"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="username" className="block text-[13px] font-medium text-ink">
                Username
              </label>
              <div className="relative">
                <UserRound size={17} className="absolute top-4 left-3.5 text-ink-subtle" />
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
                  placeholder="Enter your username"
                  className="field h-12 bg-paper/40 px-10 placeholder:text-ink-subtle/90"
                />
              </div>
              {isSignUp && (
                <p className="text-[11px] text-ink-subtle">
                  Use 3–32 letters, numbers, hyphens or underscores.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-[13px] font-medium text-ink">
                Password
              </label>
              <div className="relative">
                <LockKeyhole size={17} className="absolute top-4 left-3.5 text-ink-subtle" />
                <input
                  id="password"
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  required
                  minLength={isSignUp ? 8 : 1}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignUp ? "At least 8 characters" : "Enter your password"}
                  className="field h-12 bg-paper/40 px-10 placeholder:text-ink-subtle/90"
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  className="icon-btn absolute top-1.5 right-1.5"
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary mt-1 h-12 w-full text-sm"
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

          <p className="mt-6 text-center text-sm text-ink-muted">
            {isSignUp ? "Already have an account? " : "New to Cadence? "}
            <Link
              href={isSignUp ? "/signin" : "/signup"}
              className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition hover:decoration-ink"
            >
              {isSignUp ? "Sign in" : "Create account"}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
