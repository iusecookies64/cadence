"use client";

import { useState, useEffect, useRef } from "react";

import { Moon, Orbit, Sun, Check, ChevronRight, RotateCcw, SkipForward, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { QueueTopicDTO } from "@/lib/queries";
import { errorMessage, revise, undoReview } from "@/lib/client-api";
import { useSound } from "./sound-provider";
import { Filigree } from "./brand-mark";
import { Dialog } from "./dialog";
import { labels, TopicInfo } from "./topic";
import { radii } from "@/lib/orbit-layout";
import { polar, SkyPlate } from "./sky-plate";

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
  const Emblem = current?.stage === "weekly" ? Moon : current?.stage === "day3" ? Orbit : Sun;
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
      <div className="run-hud flex items-center justify-between gap-3 px-4 py-3 sm:px-10">
        <div className="flex items-center gap-4">
          <h1 className="font-game text-lg sm:text-2xl">Revision Run</h1>
          <span className="font-mono text-xs text-white">
            {Math.min(deck.length, steps.length + 1)} / {deck.length}
          </span>
        </div>
        <button disabled={busy} className="btn" onClick={exit}>
          <X size={16} />
          Exit
        </button>
      </div>
      <div className="h-1 bg-[#384666]">
        <div
          className="h-full bg-[#ffd379] transition-all"
          style={{ width: `${(100 * steps.length) / deck.length}%` }}
        />
      </div>
      <section className="run-board">
        {current ? (
          <>
            <div className="run-tally flex items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-2">
                <span className="cadence-meter flex h-8 items-center gap-1" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, i) => (
                    <span
                      key={i}
                      className={i <= chain ? "bg-brass" : "bg-[#7581a2]"}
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
                <div className="absolute inset-0 translate-y-2 rotate-[-2deg] rounded-lg border-2 border-[#d9ad62] bg-[#112342] shadow-xl" />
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
                className="game-frame recall-card touch-pan-y"
                aria-live="polite"
              >
                <Filigree />
                <div className="station-seal" aria-hidden="true">
                  <Emblem size={26} strokeWidth={1.5} />
                </div>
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
            <div className="run-actions">
              <button
                aria-keyshortcuts="S"
                className="btn"
                onClick={() => act("skip")}
                disabled={busy}
              >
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
            <p className="text-xs text-white sm:hidden">Swipe right to revise or left to skip.</p>
          </>
        ) : (
          <div
            className="game-frame animate-fade-up grid justify-items-center gap-5 p-7"
            aria-live="polite"
          >
            <Filigree />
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
            <h2 className="font-game text-2xl sm:text-3xl">Run complete</h2>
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
          <p role="alert" className="rounded bg-[#421b19] p-2 text-sm text-[#ffd7c7]">
            {error}
          </p>
        )}
        <button
          aria-keyshortcuts="Z"
          disabled={busy || !steps.length}
          className="run-undo mx-auto flex items-center gap-2 p-2 text-sm"
          onClick={() => act("undo")}
        >
          <RotateCcw size={14} />
          Undo <kbd>Z</kbd>
        </button>
      </section>
    </Dialog>
  );
}
