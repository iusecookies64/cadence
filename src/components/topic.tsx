"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, RotateCcw, Trash2 } from "lucide-react";
import { save, errorMessage } from "@/lib/client-api";
import { getSubjectColor } from "@/lib/colors";
import type { ChapterTopicMiniDTO, QueueTopicDTO } from "@/lib/queries";
import { formatRelativeDue, formatCompactDate, WEEKLY_TARGET_REVIEWS } from "@/lib/schedule";
import { useToast } from "./toast-provider";
import { Dialog } from "./dialog";

export const stages = ["day0", "day3", "weekly"] as const;
export type Stage = (typeof stages)[number];
export const labels = { day0: "Same-Day", day3: "3-Day", weekly: "Sunday", solidified: "Solidified" };

export function TopicInfo({ topic, today }: { topic: QueueTopicDTO; today: string }) {
  const due = topic.nextDueDate && formatRelativeDue(topic.nextDueDate, today);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-relaxed text-ink-muted">
      <span className={`inline-block size-2 rounded-full ${getSubjectColor(topic.subjectColor).dot}`} />
      <span>
        {topic.subjectName} / {topic.chapterName}
      </span>
      {due && <span className={due.overdue ? "text-day3" : ""}>{due.text}</span>}
      {topic.stage === "weekly" && (
        <span className="font-mono text-weekly">
          Pass {topic.weeklyCompletedCount + 1}/{WEEKLY_TARGET_REVIEWS}
        </span>
      )}
    </div>
  );
}

export function TopicEditor({
  topic,
  close,
  onSaved = close,
}: {
  topic: ChapterTopicMiniDTO;
  close: () => void;
  onSaved?: () => void;
}) {
  const [title, setTitle] = useState(topic.title);
  const [notes, setNotes] = useState(topic.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const { showToast } = useToast();
  async function update(action: "edit" | "reset" | "delete", event?: FormEvent) {
    event?.preventDefault();
    if (busy) return;
    if (
      action !== "edit" &&
      !window.confirm(
        action === "reset"
          ? "Clear this topic’s revision progress and return it to Same-Day?"
          : "Permanently delete this topic?",
      )
    )
      return;
    setBusy(true);
    try {
      await save(
        `/api/topics/${topic.id}`,
        action === "edit" ? { title, notes } : action === "reset" ? { action } : undefined,
        action === "delete" ? "DELETE" : "PATCH",
      );
      showToast({
        message:
          action === "edit"
            ? "Topic updated."
            : action === "reset"
              ? "Returned to Same-Day."
              : "Topic deleted.",
      });
      onSaved();
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog label="Edit topic" kind="sheet" close={close} busy={busy}>
      <p className="text-sm text-ink-muted">
        {labels[topic.stage]} · Learned {formatCompactDate(topic.learnedDate, true)}
      </p>
      <form className="grid gap-5 text-sm" onSubmit={(e) => update("edit", e)}>
        <label>
          Topic
          <textarea
            data-focus
            required
            rows={3}
            maxLength={500}
            className="field mt-2"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label>
          Note
          <textarea
            rows={5}
            maxLength={3000}
            className="field mt-2"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        <button className="btn btn-primary" disabled={busy || !title.trim()}>
          <Check size={16} />
          Save changes
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-day3">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-5">
        <button disabled={busy} className="btn" onClick={() => update("reset")}>
          <RotateCcw size={15} />
          Restart in Same-Day
        </button>
        <button disabled={busy} className="btn text-day3" onClick={() => update("delete")}>
          <Trash2 size={15} />
          Delete
        </button>
      </div>
    </Dialog>
  );
}
