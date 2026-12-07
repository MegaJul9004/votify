"use client";

import { formatNumber, formatPercent } from "@/lib/poll-utils";
import { cn } from "@/lib/utils";

export interface DonutSegment {
  id: string;
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  mode?: "percent" | "absolute";
  highlightId?: string | null;
  progress?: number;
  centerLabel?: string;
  className?: string;
}

export function DonutChart({
  segments,
  size = 180,
  thickness = 22,
  mode = "percent",
  highlightId,
  progress = 0,
  centerLabel,
  className,
}: DonutChartProps) {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const outerRingPad = 7;
  const radius = Math.max(10, (size - thickness) / 2 - outerRingPad);
  const circumference = 2 * Math.PI * radius;

  const progressRadius = size / 2 - 3;
  const progressCircumference = 2 * Math.PI * progressRadius;
  const clampedProgress = Math.max(0, Math.min(1, progress));

  let cumulative = 0;
  const topSegment = segments.reduce<DonutSegment | null>(
    (best, cur) => (!best || cur.value > best.value ? cur : best),
    null,
  );

  const ariaSummary =
    total === 0
      ? "Noch keine Stimmen abgegeben."
      : segments
          .map(
            (s) =>
              `${s.label}: ${formatNumber(s.value)} (${formatPercent(s.value, total)})`,
          )
          .join(", ");

  const defaultCenterMain =
    mode === "percent" && total > 0 && topSegment
      ? formatPercent(topSegment.value, total)
      : formatNumber(total);

  const defaultCenterSub =
    centerLabel ??
    (mode === "percent" && total > 0 && topSegment
      ? "Führend"
      : total === 1
        ? "Stimme"
        : "Stimmen");

  return (
    <div
      role="img"
      aria-label={`Ergebnis-Diagramm: ${ariaSummary}`}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center select-none",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 overflow-visible"
      >
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={thickness}
          className="text-zinc-200/90 dark:text-zinc-800/90"
        />

        {/* Segment arcs */}
        {total > 0 &&
          segments.map((seg) => {
            const val = Math.max(0, seg.value);
            if (val === 0) return null;

            const fraction = val / total;
            const dashLength = fraction * circumference;
            const dashOffset = -cumulative * circumference;
            cumulative += fraction;

            const isHighlighted = highlightId === seg.id;
            const dimmed = Boolean(highlightId && !isHighlighted);

            return (
              <circle
                key={seg.id}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isHighlighted ? thickness + 3 : thickness}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                style={{
                  transition:
                    "stroke-dasharray 500ms cubic-bezier(0.22, 1, 0.36, 1), stroke-dashoffset 500ms cubic-bezier(0.22, 1, 0.36, 1), opacity 250ms ease",
                  opacity: dimmed ? 0.65 : 1,
                }}
              />
            );
          })}

        {/* Long-press feedback ring */}
        {clampedProgress > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={progressRadius}
            fill="none"
            stroke="#a855f7"
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeDasharray={`${clampedProgress * progressCircumference} ${progressCircumference}`}
          />
        )}
      </svg>

      {/* Center metric */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
        <span
          className={cn(
            "font-bold tracking-tight text-zinc-900 tabular-nums dark:text-zinc-50",
            size >= 160 ? "text-2xl" : "text-base",
          )}
        >
          {defaultCenterMain}
        </span>
        <span
          className={cn(
            "font-medium text-zinc-500 dark:text-zinc-400",
            size >= 160 ? "text-xs" : "text-[10px]",
          )}
        >
          {defaultCenterSub}
        </span>
      </div>
    </div>
  );
}
