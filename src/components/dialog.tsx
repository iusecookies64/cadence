"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function Dialog({
  label,
  children,
  close,
  busy = false,
  kind = "palette",
}: {
  label: string;
  children: ReactNode;
  close: () => void;
  busy?: boolean;
  kind?: "palette" | "sheet" | "run";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-focus]")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={`cadence-dialog ${kind}`}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy && kind !== "run") close();
      }}
    >
      <div className={kind === "run" ? "flex min-h-full flex-col" : "space-y-5 p-5 sm:p-7"}>
        {kind !== "run" && (
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-3xl tracking-tight">{label}</h2>
            <button
              className="icon-btn"
              type="button"
              aria-label="Close"
              disabled={busy}
              onClick={close}
            >
              <X size={19} />
            </button>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}
