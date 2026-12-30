"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { BrandMark, Filigree } from "./brand-mark";
import { ThemeToggle, SoundToggle } from "./theme-toggle";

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
    <main className="title-screen">
      <div className="game-tools">
        <SoundToggle />
        <ThemeToggle />
      </div>
      <div className="title-content animate-fade-up">
        <header className="game-title">
          <BrandMark className="title-compass" />
          <h1>Cadence</h1>
          <p className="engraving">The Study Orrery</p>
        </header>
        <section className="title-menu game-frame">
          <Filigree />
          <h2 className="engraving">{isSignUp ? "Create account" : "Sign in"}</h2>
          <form onSubmit={handleSubmit}>
            {error && (
              <p role="alert" className="text-center text-sm text-day3">
                {error}
              </p>
            )}
            <div className="relative">
              <label htmlFor="username" className="sr-only">
                Username
              </label>
              <UserRound aria-hidden="true" />
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                minLength={isSignUp ? 3 : 1}
                maxLength={32}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="field"
              />
              {isSignUp && (
                <p className="mt-1.5 text-xs text-ink-muted">
                  Use 3–32 letters, numbers, hyphens or underscores.
                </p>
              )}
            </div>
            <div className="relative">
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <LockKeyhole aria-hidden="true" />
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
                placeholder="Password"
                className="field"
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                className="icon-btn absolute top-1/2 right-1 size-10 -translate-y-1/2"
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {isSignUp && (
              <p className="-mt-1 text-xs text-ink-muted">Use at least 8 characters.</p>
            )}
            <button type="submit" disabled={submitting} className="btn btn-primary game-action">
              {submitting
                ? isSignUp
                  ? "Creating account…"
                  : "Signing in…"
                : isSignUp
                  ? "Create account"
                  : "Enter observatory"}
            </button>
          </form>
          <p className="text-center text-[13px] text-ink-muted">
            {isSignUp ? "Already have an account? " : "New to Cadence? "}
            <Link
              href={isSignUp ? "/signin" : "/signup"}
              className="text-brass font-semibold hover:underline underline-offset-4"
            >
              {isSignUp ? "Sign in" : "Create account"}
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
