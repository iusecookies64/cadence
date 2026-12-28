"use client";

import { useState, useEffect, useRef } from "react";

import { Check, ChevronRight, RotateCcw, SkipForward, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { QueueTopicDTO } from "@/lib/queries";
import { errorMessage, revise, undoReview } from "@/lib/client-api";
import { useSound } from "./sound-provider";
import { Dialog } from "./dialog";
import { labels, TopicInfo } from "./topic";
import { polar, radii, SkyPlate } from "./sky-plate";

type Step = { topic: QueueTopicDTO; result?: Awaited<ReturnType<typeof revise>> };

export function RevisionRun({
  items,
  today,
  close,
}: {
  items: QueueTopicDTO[];
  today: string;
  close: () => void;
}) {
  // Snapshot the deck. A refresh after exiting will reconcile the rest of the app.
  const [deck] = useState(items);
  const [steps, setSteps] = useState<Step[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [direction, setDirection] = useState(1);
  const lock = useRef(false);
  const { play, combo } = useSound();
  const reduce = useReducedMotion();

  const current = deck[steps.length];
  const completed = steps.filter((s) => s.result);
  const points = completed.reduce((sum, s) => sum + (s.result?.points ?? 0), 0);
  const chain = steps.reduce((n, s) => (s.result ? n + 1 : 0), 0);
  const solid = completed.filter((s) => s.result?.solid).length;
  const exit = () => {
    if (lock.current) return;
    close();
  };

  async function act(action: "revise" | "skip" | "undo") {
    if (lock.current || (action === "undo" ? !steps.length : !current)) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      setDirection(action === "revise" ? 1 : -1);
      if (action === "undo") {
        const step = steps[steps.length - 1];
        if (step.result) await undoReview(step.result.reviewLogId);
        setSteps(steps.slice(0, -1));
        play("select");
      } else if (action === "skip") {
        setSteps([...steps, { topic: current }]);
        play("tick");
      } else {
        const result = await revise(current);
        setSteps([...steps, { topic: current, result }]);
        play(result.sound);
        if (chain) combo(chain);
        if (
          completed.filter((s) => s.topic.stage === current.stage).length + 1 ===
          deck.filter((t) => t.stage === current.stage).length
        )
          play("cadence");
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) return;
      const k = e.key.toLowerCase();
      if (![" ", "arrowright", "s", "z"].includes(k)) return;
      e.preventDefault();
      void act(k === "z" ? "undo" : k === "s" ? "skip" : "revise");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return (
    <Dialog label="Revision Run" kind="run" close={exit} busy={busy}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-10">
        <div className="flex items-center gap-4">
          <h1 className="font-display text-xl sm:text-2xl">Revision Run</h1>
          <span className="font-mono text-xs text-ink-muted">
            {Math.min(deck.length, steps.length + 1)} / {deck.length}
          </span>
        </div>
        <button disabled={busy} className="btn" onClick={exit}>
          <X size={16} />
          Exit
        </button>
      </div>
      <div className="h-1 bg-line">
        <div
          className="h-full bg-brass-bright transition-all"
          style={{ width: `${(100 * steps.length) / deck.length}%` }}
        />
      </div>
      <section className="mx-auto flex w-full max-w-[650px] flex-1 flex-col justify-center gap-7 px-5 py-8 text-center">
        {current ? (
          <>
            <div className="flex items-center justify-between gap-4 font-mono text-xs text-brass">
              <div className="flex items-center gap-2">
                <span className="cadence-meter flex h-8 items-center gap-1" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, i) => (
                    <span
                      key={i}
                      className={i <= chain ? "bg-brass" : "bg-line-strong"}
                      style={{ height: 8 + (i % 3) * 4, animationDelay: i * 65 + "ms" }}
                    />
                  ))}
                </span>
                {chain} in a row
              </div>
              <span aria-live="polite">+{points} lumen</span>
            </div>
            <div className="relative">
              {steps.length + 1 < deck.length && (
                <div className="panel absolute inset-0 translate-y-2 rotate-[-2deg] rounded-3xl" />
              )}
              <motion.article
                key={current.id}
                drag={!busy ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={reduce ? 0 : 0.45}
                onDragEnd={(_, info) => {
                  if (Math.abs(info.offset.x) > 75) void act(info.offset.x > 0 ? "revise" : "skip");
                }}
                initial={{ opacity: 0, x: reduce ? 0 : direction * 38 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25 }}
                className="relative flex min-h-[300px] touch-pan-y flex-col items-center justify-center gap-5 rounded-3xl border border-line-strong bg-card p-6 shadow-panel sm:p-12"
                aria-live="polite"
              >
                <p className="atlas-label" style={{ color: `var(--${current.stage})` }}>
                  {labels[current.stage]} orbit
                </p>
                <h2 className="max-w-full font-display text-3xl leading-tight tracking-tight sm:text-4xl">
                  {current.title}
                </h2>
                <TopicInfo topic={current} today={today} />
                {current.notes && (
                  <p className="max-h-[25vh] w-full overflow-auto border-t border-line pt-5 text-left text-sm leading-relaxed whitespace-pre-wrap text-ink-muted">
                    {current.notes}
                  </p>
                )}
              </motion.article>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button aria-keyshortcuts="S" className="btn" onClick={() => act("skip")} disabled={busy}>
                <SkipForward size={16} />
                Skip <kbd>S</kbd>
              </button>
              <button
                aria-keyshortcuts="Space ArrowRight"
                className="btn btn-primary"
                onClick={() => act("revise")}
                disabled={busy}
              >
                <Check size={17} />
                Revised <kbd>Space</kbd>
              </button>
            </div>
            <p className="text-xs text-ink-muted sm:hidden">Swipe right to revise or left to skip.</p>
          </>
        ) : (
          <div className="animate-fade-up grid justify-items-center gap-5" aria-live="polite">
            <div className="relative aspect-square w-52">
              <SkyPlate />
              <svg viewBox="-310 -310 620 620" className="absolute inset-0" aria-hidden="true">
                {steps.map(({ topic, result }, i) => {
                  const angle = i * 137.51;
                  const from = polar(angle, radii[topic.stage]);
                  const to = polar(
                    angle + (result ? 30 : 0),
                    radii[result?.topic.stage ?? topic.stage],
                  );
                  return (
                    <motion.circle
                      key={topic.id}
                      r="12"
                      fill={result?.solid ? "var(--brass)" : "var(--weekly)"}
                      initial={{ cx: from.x, cy: from.y }}
                      animate={{ cx: to.x, cy: to.y }}
                      transition={{
                        duration: reduce ? 0 : 1.1,
                        delay: reduce ? 0 : Math.min(i, 10) * 0.06,
                      }}
                    />
                  );
                })}
              </svg>
            </div>
            <h2 className="font-display text-4xl">Run complete</h2>
            <p>
              {completed.length} revised · {solid} solidified ·{" "}
              <strong className="text-brass">+{points} lumen</strong>
            </p>
            {completed.length < deck.length && (
              <p className="text-sm text-ink-muted">
                {deck.length - completed.length} skipped and still in your queues.
              </p>
            )}
            <button className="btn btn-primary" disabled={busy} onClick={exit}>
              Back to the Orrery <ChevronRight size={16} />
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-day3">
            {error}
          </p>
        )}
        <button
          aria-keyshortcuts="Z"
          disabled={busy || !steps.length}
          className="mx-auto flex items-center gap-2 p-2 text-xs text-ink-muted"
          onClick={() => act("undo")}
        >
          <RotateCcw size={14} />
          Undo <kbd>Z</kbd>
        </button>
      </section>
    </Dialog>
  );
}
