"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  BookOpen,
  Check,
  Cog,
  Globe,
  SlidersHorizontal,
  Lock,
  Monitor,
  Moon,
  Sun,
} from "lucide-react";
import type { SafeUser } from "@/lib/auth";
import { formatCompactDate } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { useTheme, type ThemeMode } from "./theme-provider";
import { useSound } from "./sound-provider";
import { useToast } from "./toast-provider";

const FALLBACK_TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Dubai",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Australia/Sydney",
];

export function SettingsView({ user }: { user: SafeUser }) {
  const router = useRouter();
  const [panel, setPanel] = useState("Game");
  const { enabled, toggle } = useSound();
  const { showToast } = useToast();
  const { theme, mounted, setTheme } = useTheme();

  const [monthlyBatchSize, setMonthlyBatchSize] = useState(user.monthlyBatchSize);
  const [timezone, setTimezone] = useState(user.timezone);
  const [timezones, setTimezones] = useState<string[]>(() =>
    FALLBACK_TIMEZONES.includes(user.timezone)
      ? FALLBACK_TIMEZONES
      : [user.timezone, ...FALLBACK_TIMEZONES],
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    try {
      const supported = (
        Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
      ).supportedValuesOf?.("timeZone");
      if (supported && supported.length > 0) {
        setTimezones(supported.includes(user.timezone) ? supported : [user.timezone, ...supported]);
      }
    } catch {
      // Keep fallback timezone list
    }
  }, [user.timezone]);

  const handleSavePrefs = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthlyBatchSize, timezone }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: payload.error || "Could not save preferences.", tone: "error" });
        return;
      }
      showToast({ message: "Preferences saved." });
      router.refresh();
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleDetectTimezone = () => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) {
        setTimezone(detected);
        if (!timezones.includes(detected)) {
          setTimezones((prev) => [detected, ...prev]);
        }
      }
    } catch {
      showToast({ message: "Could not detect browser timezone.", tone: "error" });
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast({ message: "New passwords do not match.", tone: "error" });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/settings/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ message: payload.error || "Could not update password.", tone: "error" });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast({ message: "Password updated." });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="station-head">
        <div className="station-heading">
          <span className="station-seal" aria-hidden="true">
            <Cog size={27} strokeWidth={1.45} />
          </span>
          <div>
            <p className="atlas-label">Player preferences</p>
            <h1 className="page-title">Settings</h1>
          </div>
        </div>
        <p className="text-xs text-ink-muted">
          <strong className="font-medium text-ink">{user.username}</strong> · joined{" "}
          {formatCompactDate(user.createdDate, true)}
        </p>
      </header>
      <div className="flex gap-2" role="group" aria-label="Settings sections">
        {[
          { name: "Game", Icon: SlidersHorizontal },
          { name: "Guide", Icon: BookOpen },
          { name: "Account", Icon: Lock },
        ].map(({ name, Icon }) => (
          <button
            key={name}
            className="btn flex-1 flex-col px-1 sm:flex-row sm:flex-initial sm:px-5 aria-pressed:border-brass aria-pressed:bg-brass-soft aria-pressed:text-brass"
            aria-pressed={panel === name}
            onClick={() => setPanel(name)}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </div>

      <div hidden={panel !== "Game"}>
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Appearance */}
          <section className="space-y-4 panel rounded-2xl p-5 sm:p-6">
            <div>
              <h2 className="font-display text-2xl">Appearance &amp; sound</h2>
              <p className="mt-0.5 text-xs text-ink-subtle">
                Choose the parchment atlas, the night sky, or your system theme.
              </p>
            </div>

            <div role="radiogroup" aria-label="Color theme" className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "light", label: "Light", icon: Sun },
                  { id: "dark", label: "Dark", icon: Moon },
                  { id: "system", label: "System", icon: Monitor },
                ] as Array<{ id: ThemeMode; label: string; icon: typeof Sun }>
              ).map((option) => {
                const Icon = option.icon;
                const active = mounted && theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setTheme(option.id)}
                    className={cn(
                      "flex flex-col items-center gap-3 rounded-lg border px-1 py-5 text-xs font-medium transition",
                      active
                        ? "border-brass bg-brass-soft text-brass"
                        : "border-line bg-linen/70 text-ink-muted hover:text-ink",
                    )}
                  >
                    <Icon size={26} strokeWidth={1.4} />
                    {option.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
              <div>
                <p className="text-sm font-medium">Sound effects</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Play soft chimes for launches, reviews and milestones on this device.
                </p>
              </div>
              <button
                role="switch"
                aria-checked={enabled}
                aria-label="Sound effects"
                className="btn shrink-0 aria-checked:bg-brass-soft"
                onClick={toggle}
              >
                {enabled ? "On" : "Off"}
              </button>
            </div>
          </section>
          {/* Preferences form */}
          <form onSubmit={handleSavePrefs} className="space-y-5 panel rounded-2xl p-5 sm:p-6">
            <div>
              <h2 className="font-display text-2xl">Revision queues</h2>
              <p className="mt-0.5 text-xs text-ink-subtle">
                Changes apply immediately to projected rotation batches and daily rollovers.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="batch-size" className="block text-xs font-medium text-ink">
                Chapters per monthly batch
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="batch-size"
                  type="number"
                  min={1}
                  max={25}
                  value={monthlyBatchSize}
                  onChange={(e) => {
                    const n = Number.parseInt(e.target.value, 10);
                    if (!Number.isNaN(n)) setMonthlyBatchSize(Math.min(25, Math.max(1, n)));
                  }}
                  className="field !w-20 font-mono"
                />
                <span className="text-xs text-ink-subtle">
                  Choose 1–25 chapters. The default is 5.
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="timezone" className="block text-xs font-medium text-ink">
                  Local timezone
                </label>
                <button
                  type="button"
                  onClick={handleDetectTimezone}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted underline decoration-line-strong underline-offset-2 hover:text-ink"
                >
                  <Globe className="h-3 w-3" />
                  Use browser timezone
                </button>
              </div>
              <select
                id="timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="field"
              >
                {timezones.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-ink-subtle">
                Determines when “today”, Sunday weekly drops, and Monthly Sundays begin.
              </p>
            </div>

            <button type="submit" disabled={savingPrefs} className="btn btn-primary">
              <Check className="h-3.5 w-3.5" />
              {savingPrefs ? "Saving..." : "Save preferences"}
            </button>
          </form>
        </div>
      </div>
      <div hidden={panel !== "Guide"}>
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="panel space-y-3 rounded-2xl p-5 text-sm sm:p-6">
            <h2 className="font-display text-2xl">Reading the Orrery</h2>
            <p className="text-ink-muted">
              Choose a planet to see a topic. When an orbit fills up, numbered planets group nearby
              topics. Open a group to see each topic, or use Topic list to browse the whole queue.
            </p>
            <h2 className="font-display text-2xl">Ranks and streaks</h2>
            <p className="text-ink-muted">
              Earn 1 lumen for Same-Day, 2 for 3-Day and 3 for each Sunday review. Solidifying a
              topic adds 10 more. A monthly chapter earns 15.
            </p>
            <p className="text-ink-muted">
              Review at least one item and clear Same-Day and 3-Day to earn a beat. Consecutive days
              build your streak. Sundays earn two beats.
            </p>
          </section>

          {/* Cadence Rules Summary */}
          <section className="panel space-y-3 rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-2xl">Cadence rules</h2>
            <ul className="space-y-2 text-xs leading-relaxed text-ink-muted">
              <li>
                <strong className="text-ink">Same-Day queue</strong> · Every logged topic lands here
                on its learned date and waits until you mark it revised.
              </li>
              <li>
                <strong className="text-ink">3-Day queue</strong> · Enters 3 days after the learned
                date (with at least a 1-day buffer if Same-Day was checked off late). New items
                always append behind pending ones.
              </li>
              <li>
                <strong className="text-ink">Sunday queue</strong> · Begins on the first Sunday
                strictly after the 3-day pass (so topics due on a Sunday aren’t doubled up) and
                solidifies after <strong className="text-ink">4 completed Sunday reviews</strong>.
              </li>
              <li>
                <strong className="text-ink">Monthly chapters</strong> · Completed chapters join a
                strict least-recently-reviewed FIFO pool once all of their topics finish their 4
                Sunday revisions (solidified). Chapters with no logged topics qualify immediately
                when marked completed. On the Sunday strictly closest to month-end, up to{" "}
                <strong className="text-ink">{monthlyBatchSize}</strong> ready chapters (excluding
                any already pending or solidified that same day) append to the active monthly queue.
              </li>
            </ul>
          </section>
        </div>
      </div>
      <div hidden={panel !== "Account"}>
        <div className="mx-auto max-w-lg">
          {/* Password form */}
          <form onSubmit={handleChangePassword} className="space-y-4 panel rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-ink-subtle" />
              <h2 className="font-display text-2xl">Change password</h2>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="current-password"
                className="block text-xs font-medium text-ink-muted"
              >
                Current password
              </label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="field"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="new-password" className="block text-xs font-medium text-ink-muted">
                  New password
                </label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="field"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-medium text-ink-muted"
                >
                  Confirm new password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="field"
                />
              </div>
            </div>

            <button type="submit" disabled={savingPassword} className="btn btn-primary">
              {savingPassword ? "Updating..." : "Update password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
