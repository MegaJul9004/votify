"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3 } from "lucide-react";
import {
  formatNumber,
  formatPercent,
  getOptionColor,
} from "@/lib/poll-utils";
import { useLongPress } from "@/hooks/useLongPress";
import { DonutChart } from "@/components/charts/DonutChart";
import { cn } from "@/lib/utils";

export interface ResultOptionItem {
  id: string;
  label: string;
  image_url: string | null;
  position: number;
  count: number;
}

interface ResultsPanelProps {
  pollId: string;
  options: ResultOptionItem[];
  highlightId?: string | null;
  headingLabel: string;
  showAnalyseButton?: boolean;
}

export function ResultsPanel({
  pollId,
  options,
  highlightId,
  headingLabel,
  showAnalyseButton = true,
}: ResultsPanelProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"percent" | "absolute">("percent");

  const toggleMode = () =>
    setMode((m) => (m === "percent" ? "absolute" : "percent"));

  const { handlers, progress } = useLongPress({
    delay: 600,
    onClick: toggleMode,
    onLongPress: () => router.push(`/poll/${pollId}/analyse`),
  });

  const sorted = [...options].sort((a, b) => a.position - b.position);
  const total = sorted.reduce((sum, opt) => sum + opt.count, 0);

  const segments = sorted.map((opt, idx) => ({
    id: opt.id,
    label: opt.label,
    value: opt.count,
    color: getOptionColor(idx),
  }));

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-950/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {headingLabel}
          </h3>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Tippen: % ↔ Stimmen · Gedrückt halten: Analyse
          </p>
        </div>

        {showAnalyseButton && (
          <Link
            href={`/poll/${pollId}/analyse`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-2xs transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <BarChart3 className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            <span>Analyse</span>
          </Link>
        )}
      </div>

      <div className="flex flex-col items-center gap-6 md:flex-row md:items-center">
        <div
          {...handlers}
          style={{ touchAction: "manipulation" }}
          className="flex shrink-0 cursor-pointer items-center justify-center rounded-full p-1 select-none transition-transform active:scale-[0.98]"
          title="Kurz klicken: % / Stimmen · Gedrückt halten: Detail-Analyse"
        >
          <DonutChart
            segments={segments}
            size={200}
            thickness={24}
            mode={mode}
            highlightId={highlightId}
            progress={progress}
          />
        </div>

        <div
          onClick={toggleMode}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              toggleMode();
            }
          }}
          className="w-full min-w-0 flex-1 cursor-pointer space-y-2.5 select-none"
        >
          {sorted.map((opt, idx) => {
            const color = getOptionColor(idx);
            const pct = total > 0 ? Math.round((opt.count / total) * 100) : 0;
            const isOwn = highlightId === opt.id;

            return (
              <div
                key={opt.id}
                className={cn(
                  "rounded-xl border p-2.5 transition-colors",
                  isOwn
                    ? "border-violet-400 bg-violet-50/70 dark:border-violet-600 dark:bg-violet-950/30"
                    : "border-zinc-200/70 bg-white dark:border-zinc-800 dark:bg-zinc-900/70",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    {opt.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={opt.image_url}
                        alt={opt.label}
                        className="h-7 w-7 shrink-0 rounded-lg object-cover"
                      />
                    )}
                    <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {opt.label}
                    </span>
                    {isOwn && (
                      <span className="shrink-0 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-900/60 dark:text-violet-300">
                        Deine Wahl
                      </span>
                    )}
                  </div>

                  <span className="shrink-0 text-sm font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                    {mode === "percent"
                      ? formatPercent(opt.count, total)
                      : `${formatNumber(opt.count)} ${opt.count === 1 ? "Stimme" : "Stimmen"}`}
                  </span>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/80 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
