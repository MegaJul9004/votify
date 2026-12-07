"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Infinity as InfinityIcon } from "lucide-react";
import { formatCountdown, getPollStatus } from "@/lib/poll-utils";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  endsAt: string | null;
  className?: string;
}

export function StatusBadge({ endsAt, className }: StatusBadgeProps) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    if (!endsAt) return;

    const endMs = new Date(endsAt).getTime();
    if (Number.isNaN(endMs) || endMs <= Date.now()) return;

    const id = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= endMs) {
        clearInterval(id);
      }
    }, 1000);

    return () => clearInterval(id);
  }, [endsAt]);

  if (!endsAt) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-300",
          className,
        )}
      >
        <InfinityIcon className="h-3.5 w-3.5" />
        <span>Never-ending</span>
      </span>
    );
  }

  const endMs = new Date(endsAt).getTime();
  const status = getPollStatus(endsAt, now ?? 0);

  if (now !== null && status === "ended") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/80 dark:text-zinc-400",
          className,
        )}
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>Beendet</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300",
        className,
      )}
    >
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span>Läuft noch</span>
      {now !== null && (
        <span className="font-mono text-[11px] tabular-nums">
          · {formatCountdown(endMs - now)}
        </span>
      )}
    </span>
  );
}
