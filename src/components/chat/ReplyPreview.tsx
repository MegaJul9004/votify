"use client";

import { useRef } from "react";
import { CornerUpLeft, Pencil, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ReplyTarget {
  id: string;
  authorName: string;
  body: string;
}

export interface EditTarget {
  id: string;
  originalBody: string;
}

export function ReplyComposerBar({
  replyTarget,
  onCancel,
}: {
  replyTarget: ReplyTarget;
  onCancel: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border-l-4 border-violet-600 bg-violet-50/80 px-3 py-2 text-xs dark:border-violet-400 dark:bg-violet-950/40">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 font-semibold text-violet-700 dark:text-violet-300">
          <CornerUpLeft className="h-3 w-3 shrink-0" />
          <span className="truncate">Antwort an {replyTarget.authorName}</span>
        </p>
        <p className="truncate text-zinc-600 dark:text-zinc-400">
          {replyTarget.body}
        </p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Zitat-Antwort abbrechen"
        className="shrink-0 rounded-lg p-1 text-zinc-400 transition hover:bg-violet-100 hover:text-zinc-700 dark:hover:bg-violet-900/50 dark:hover:text-zinc-200 cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function EditComposerBar({
  editTarget,
  onCancel,
  label = "Nachricht bearbeiten",
}: {
  editTarget: EditTarget;
  onCancel: () => void;
  label?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border-l-4 border-amber-500 bg-amber-50/80 px-3 py-2 text-xs dark:border-amber-400 dark:bg-amber-950/40">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-300">
          <Pencil className="h-3 w-3 shrink-0" />
          <span>{label}</span>
        </p>
        <p className="truncate text-zinc-600 dark:text-zinc-400">
          {editTarget.originalBody}
        </p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Bearbeitung abbrechen"
        className="shrink-0 rounded-lg p-1 text-zinc-400 transition hover:bg-amber-100 hover:text-zinc-700 dark:hover:bg-amber-900/50 dark:hover:text-zinc-200 cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function QuotedMessageBubble({
  authorName,
  body,
  onClick,
  inverted = false,
}: {
  authorName: string;
  body: string;
  onClick: () => void;
  inverted?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "mb-1.5 flex w-full flex-col rounded-lg border-l-3 px-2.5 py-1.5 text-left text-[11px] transition cursor-pointer",
        inverted
          ? "border-white/80 bg-black/20 text-white/95 hover:bg-black/30"
          : "border-violet-500 bg-zinc-200/60 text-zinc-700 hover:bg-zinc-200 dark:border-violet-400 dark:bg-zinc-800/80 dark:text-zinc-300 dark:hover:bg-zinc-800",
      )}
    >
      <span className="truncate font-semibold">{authorName}</span>
      <span className="line-clamp-2 opacity-85">{body}</span>
    </button>
  );
}

export function useSwipeToReply(onTrigger: () => void) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      if (t) startRef.current = { x: t.clientX, y: t.clientY };
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      const t = e.changedTouches[0];
      if (!start || !t) return;
      const dx = t.clientX - start.x;
      const dy = Math.abs(t.clientY - start.y);
      if (dx > 55 && dx > dy * 1.5) {
        onTrigger();
      }
    },
  };
}

export function scrollToQuotedElement(elementId: string) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("ring-2", "ring-violet-500");
  setTimeout(() => {
    el.classList.remove("ring-2", "ring-violet-500");
  }, 1400);
}
