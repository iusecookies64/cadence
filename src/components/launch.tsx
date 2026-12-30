"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { Check, ChevronDown, CornerDownLeft, FileText, Plus, Search, Sparkles } from "lucide-react";
import type { SubjectColorKey } from "@/db/schema";
import type { ChapterOptionDTO, ObservatoryData, SubjectOptionDTO } from "@/lib/queries";
import { SUBJECT_COLORS, getSubjectColor } from "@/lib/colors";
import { save, errorMessage } from "@/lib/client-api";
import { formatShortDate } from "@/lib/schedule";
import { Dialog } from "./dialog";
import { useSound } from "./sound-provider";
import { useToast } from "./toast-provider";

type Observatory = {
  progress: ObservatoryData["progress"];
  launch: (chapterId?: string) => void;
  launchedId?: string;
};
const Context = createContext<Observatory | null>(null);
export const useObservatory = () => useContext(Context)!;

export function ObservatoryProvider({
  data,
  children,
}: {
  data: ObservatoryData;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [chapterId, setChapterId] = useState("");
  const [launchedId, setLaunchedId] = useState<string>();
  const lastChapter = useRef("");
  const previous = useRef(data.progress);
  const { showToast } = useToast();
  const { play } = useSound();
  const pathname = usePathname();

  function launch(id?: string) {
    setChapterId(id || lastChapter.current);
    setOpen(true);
    play("select");
  }

  useEffect(() => {
    const next = data.progress;
    const earned = next.achievements.filter(
      (achievement, i) => achievement.earned && !previous.current.achievements[i].earned,
    );
    if (next.rank.minimum > previous.current.rank.minimum) {
      showToast({ message: `New rank · ${next.rank.name}` });
      play("levelup");
    } else if (earned.length) play("achievement");
    if (earned.length) showToast({ message: `Unlocked · ${earned.map((a) => a.name).join(" · ")}` });
    previous.current = next;
  }, [data.progress, play, showToast]);

  useEffect(() => {
    if (!launchedId) return;
    const timer = setTimeout(() => setLaunchedId(undefined), 4000);
    return () => clearTimeout(timer);
  }, [launchedId]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.altKey ||
        e.isComposing ||
        document.querySelector("dialog[open]")
      )
        return;
      const command = e.ctrlKey || e.metaKey;
      if (command ? e.key.toLowerCase() !== "k" : e.key.toLowerCase() !== "n") return;
      if (
        !command &&
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.matches("input,textarea,select"))
      )
        return;
      e.preventDefault();
      launch();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return (
    <Context.Provider value={{ progress: data.progress, launch, launchedId }}>
      {children}
      {open && (
        <LaunchPalette
          data={data}
          initial={chapterId}
          close={() => setOpen(false)}
          done={(id, chapter) => {
            lastChapter.current = chapter;
            setOpen(false);
            if (pathname === "/") setLaunchedId(id);
          }}
        />
      )}
    </Context.Provider>
  );
}

export function ColorPicker({
  value,
  change,
}: {
  value: SubjectColorKey;
  change: (key: SubjectColorKey) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2.5" role="group" aria-label="Subject color">
      {SUBJECT_COLORS.map((c) => (
        <button
          key={c.key}
          type="button"
          aria-label={c.label}
          title={c.label}
          aria-pressed={value === c.key}
          className="grid size-6 place-items-center rounded-full text-white transition hover:scale-110"
          style={{ backgroundColor: c.swatch }}
          onClick={() => change(c.key)}
        >
          {value === c.key && <Check size={15} />}
        </button>
      ))}
    </div>
  );
}

function matches(text: string, query: string) {
  const haystack = text.toLowerCase();
  let i = 0;
  for (const ch of query.trim().toLowerCase()) {
    if (ch === " ") continue;
    const found = haystack.indexOf(ch, i);
    if (found < 0) return false;
    i = found + 1;
  }
  return true;
}

function ChapterLabel({
  chapter,
  subject,
}: {
  chapter: ChapterOptionDTO;
  subject?: SubjectOptionDTO;
}) {
  return (
    <span className="grid min-w-0 flex-1 gap-1">
      <span className="font-medium leading-snug text-ink">{chapter.name}</span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className={`size-2 shrink-0 rounded-full ${getSubjectColor(subject?.color).dot}`} />
          {subject?.name}
        </span>
        {chapter.status === "completed" && (
          <span className="rounded border border-weekly-line bg-weekly-soft px-1.5 text-[11px] text-weekly">
            Completed
          </span>
        )}
      </span>
    </span>
  );
}

function LaunchPalette({
  data,
  initial,
  close,
  done,
}: {
  data: ObservatoryData;
  initial: string;
  close: () => void;
  done: (id: string, chapter: string) => void;
}) {
  const [subjects, setSubjects] = useState(data.subjects);
  const [chapters, setChapters] = useState(data.chapters.filter((c) => c.status !== "retired"));
  const [selected, setSelected] = useState<ChapterOptionDTO | undefined>(
    chapters.find((c) => c.id === initial) ??
      chapters.find((c) => c.status === "in_progress") ??
      chapters[0],
  );
  const [mode, setMode] = useState<"topic" | "subject" | "chapter" | "search">(
    selected ? "topic" : subjects.length ? "chapter" : "subject",
  );
  const [subjectId, setSubjectId] = useState(selected?.subjectId || subjects[0]?.id || "");
  const [name, setName] = useState("");
  const [color, setColor] = useState<SubjectColorKey>("forest");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [date, setDate] = useState(data.today);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const titleInput = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { play } = useSound();
  const { showToast } = useToast();
  const byId = new Map(subjects.map((s) => [s.id, s]));
  const filtered = chapters.filter((c) => matches(`${byId.get(c.subjectId)?.name} ${c.name}`, query));
  function choose(c: ChapterOptionDTO) {
    setSelected(c);
    setSubjectId(c.subjectId);
    setMode("topic");
    setQuery("");
    setCursor(0);
    titleInput.current?.focus();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (mode === "search") {
      if (filtered[cursor]) choose(filtered[cursor]);
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (mode === "subject") {
        const { subject } = await save<{ subject: SubjectOptionDTO }>("/api/subjects", { name, color });
        setSubjects([...subjects, subject]);
        setSubjectId(subject.id);
        setMode("chapter");
        setName("");
      } else if (mode === "chapter") {
        const { chapter } = await save<{ chapter: ChapterOptionDTO }>("/api/chapters", {
          name,
          subjectId,
        });
        setChapters([...chapters, chapter]);
        choose(chapter);
        setName("");
      } else if (selected && title.trim()) {
        const { topic } = await save<{ topic: { id: string } }>("/api/topics", {
          chapterId: selected.id,
          title,
          notes,
          learnedDate: date,
        });
        done(topic.id, selected.id);
        play("launch");
        showToast({
          message:
            date > data.today
              ? `Scheduled for ${formatShortDate(date)}.`
              : "Topic launched into Same-Day.",
        });
      }
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const creating = mode === "subject" || mode === "chapter";
  return (
    <Dialog label="Launch a topic" close={close} busy={busy}>
      <form onSubmit={submit} className="space-y-4">
        <input
          data-focus
          ref={titleInput}
          aria-label="Topic"
          className="field !text-base"
          value={title}
          maxLength={500}
          placeholder="What did you learn?"
          onChange={(e) => setTitle(e.target.value)}
        />
        {mode === "topic" && selected && (
          <button
            type="button"
            title="Find a subject or chapter"
            className="field flex items-center gap-2 text-left"
            onClick={() => setMode("search")}
          >
            <ChapterLabel chapter={selected} subject={byId.get(selected.subjectId)} />
            <ChevronDown size={16} className="shrink-0 text-brass" />
          </button>
        )}
        {mode === "search" && (
          <div className="overflow-hidden rounded-md border border-line-strong bg-card focus-within:border-brass focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brass-bright">
            <div className="flex items-center gap-2.5 border-b border-line px-3">
              <Search size={16} className="shrink-0 text-brass" />
              <input
                autoFocus
                className="min-w-0 flex-1 py-3 text-base placeholder:text-ink-subtle !outline-none sm:text-sm"
                role="combobox"
                aria-expanded="true"
                aria-controls="chapter-options"
                aria-autocomplete="list"
                aria-activedescendant={filtered[cursor] ? `chapter-option-${cursor}` : undefined}
                placeholder="Find a subject or chapter"
                aria-label="Find a subject or chapter"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCursor(0);
                  results.current?.scrollTo(0, 0);
                }}
                onKeyDown={(e) => {
                  if (!["ArrowDown", "ArrowUp"].includes(e.key) || !filtered.length) return;
                  e.preventDefault();
                  const next =
                    (cursor + (e.key === "ArrowDown" ? 1 : -1) + filtered.length) % filtered.length;
                  setCursor(next);
                  results.current?.children[next]?.scrollIntoView({ block: "nearest" });
                }}
              />
            </div>
            <div
              id="chapter-options"
              role="listbox"
              aria-label="Chapters"
              className="max-h-56 space-y-1 overflow-y-auto p-1.5"
              ref={results}
            >
              {filtered.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  id={`chapter-option-${i}`}
                  role="option"
                  aria-selected={selected?.id === c.id}
                  tabIndex={-1}
                  className={`flex w-full items-center gap-2 rounded border px-2.5 py-2 text-left text-sm hover:bg-linen ${cursor === i ? "border-brass-line bg-brass-soft" : "border-transparent"}`}
                  onClick={() => choose(c)}
                >
                  <ChapterLabel chapter={c} subject={byId.get(c.subjectId)} />
                  {selected?.id === c.id && <Check size={17} className="shrink-0 text-brass" />}
                </button>
              ))}
            </div>
            {!filtered.length && (
              <p role="status" className="px-3 pb-3 text-sm text-ink-muted">No matching chapter</p>
            )}
          </div>
        )}
        {creating && (
          <div className="space-y-3 rounded-xl border border-line bg-paper/70 p-4">
            <p className="text-sm font-medium">
              {mode === "subject" ? "Create a subject" : "Add a chapter"}
            </p>
            {mode === "chapter" && (
              <select
                aria-label="Subject"
                className="field"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <input
              key={mode}
              required
              autoFocus
              className="field"
              aria-label={mode === "subject" ? "Subject name" : "Chapter name"}
              placeholder={mode === "subject" ? "Subject name" : "Chapter name"}
              maxLength={mode === "subject" ? 120 : 180}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {mode === "subject" && <ColorPicker value={color} change={setColor} />}
          </div>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-muted">
          {mode !== "subject" && (
            <button
              type="button"
              className="inline-flex items-center gap-1"
              onClick={() => {
                setMode("subject");
                setName("");
                setError("");
              }}
            >
              <Plus size={14} /> Subject
            </button>
          )}
          {mode !== "chapter" && subjects.length > 0 && (
            <button
              type="button"
              className="inline-flex items-center gap-1"
              onClick={() => {
                setMode("chapter");
                setName("");
                setError("");
              }}
            >
              <Plus size={14} /> Chapter
            </button>
          )}
          {mode !== "topic" && selected && (
            <button
              type="button"
              onClick={() => {
                choose(selected);
                setError("");
              }}
            >
              Cancel
            </button>
          )}
        </div>
        {!creating && mode !== "search" && (
          <>
            <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
              <button
                type="button"
                className="flex items-center gap-1"
                onClick={() => setNoteOpen(!noteOpen)}
              >
                <FileText size={14} />
                {noteOpen ? "Hide note" : notes ? "Edit note" : "Add note"}
              </button>
              <label>
                Learned{" "}
                <input
                  type="date"
                  className="rounded-md border border-line p-1.5"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
            </div>
            {noteOpen && (
              <textarea
                autoFocus
                className="field"
                aria-label="Topic note"
                placeholder="Pages, notes or a recall prompt"
                rows={3}
                maxLength={3000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            )}
          </>
        )}
        {error && (
          <p role="alert" className="text-sm text-day3">
            {error}
          </p>
        )}
        <button
          className="btn btn-primary w-full"
          disabled={
            busy || (creating ? !name.trim() : mode === "search" ? !filtered.length : !title.trim())
          }
        >
          <Sparkles size={16} />
          {busy
            ? "Saving…"
            : creating
              ? `Create ${mode}`
              : mode === "search"
                ? "Choose chapter"
                : "Launch topic"}
          <CornerDownLeft size={14} />
        </button>
      </form>
    </Dialog>
  );
}
