"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ToastOptions {
  message: string;
  tone?: "neutral" | "success" | "error";
  undoLabel?: string;
  onUndo?: () => Promise<void> | void;
  durationMs?: number;
}

interface ActiveToast extends ToastOptions {
  id: number;
  undoing: boolean;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (options: ToastOptions) => {
      const id = nextIdRef.current++;
      const duration = options.durationMs ?? (options.onUndo ? 6500 : 3800);
      setToasts((prev) => [...prev.slice(-2), { ...options, id, undoing: false }]);
      const timer = setTimeout(() => dismiss(id), duration);
      timersRef.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      for (const timer of map.values()) clearTimeout(timer);
      map.clear();
    };
  }, []);

  const handleUndo = async (toast: ActiveToast) => {
    if (!toast.onUndo || toast.undoing) return;
    const timer = timersRef.current.get(toast.id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(toast.id);
    }
    setToasts((prev) => prev.map((t) => (t.id === toast.id ? { ...t, undoing: true } : t)));
    try {
      await toast.onUndo();
    } finally {
      dismiss(toast.id);
    }
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              "animate-toast-in pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border px-4 py-2.5 text-sm shadow-lg shadow-black/10",
              toast.tone === "error"
                ? "border-[#6E261B] bg-[#3E1610] text-[#FDECE9]"
                : "border-popover-line bg-popover text-popover-ink",
            )}
          >
            <span className="leading-snug">{toast.message}</span>
            {toast.onUndo && (
              <button
                type="button"
                disabled={toast.undoing}
                onClick={() => handleUndo(toast)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/12 px-2.5 py-1 text-xs font-medium text-[#FCE5B8] transition hover:bg-white/20 disabled:opacity-50"
              >
                <RotateCcw className="h-3 w-3" />
                {toast.undoing ? "Undoing..." : (toast.undoLabel ?? "Undo")}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded p-0.5 text-white/60 transition hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
