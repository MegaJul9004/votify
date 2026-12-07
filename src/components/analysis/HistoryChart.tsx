"use client";

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDateTime, formatNumber } from "@/lib/poll-utils";
import type { TimelineSamplePoint } from "@/lib/timeline";

export interface HistoryChartOption {
  id: string;
  label: string;
  color: string;
}

interface HistoryChartProps {
  data: TimelineSamplePoint[];
  options: HistoryChartOption[];
  start: number;
  end: number;
  currentTime: number;
  onSelectTime: (t: number) => void;
}

function formatAxisTick(ms: number, spanMs: number): string {
  const d = new Date(ms);
  if (spanMs <= 48 * 60 * 60 * 1000) {
    return new Intl.DateTimeFormat("de-DE", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  }
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
  }).format(d);
}

export function HistoryChart({
  data,
  options,
  start,
  end,
  currentTime,
  onSelectTime,
}: HistoryChartProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const spanMs = Math.max(1000, end - start);

  if (!mounted) {
    return (
      <div className="h-72 w-full animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800/60" />
    );
  }

  return (
    <div className="h-72 w-full select-none">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
          onClick={(state) => {
            if (!state) return;
            const rawLabel = state.activeLabel;
            if (rawLabel !== undefined && rawLabel !== null) {
              const numeric = Number(rawLabel);
              if (Number.isFinite(numeric)) {
                onSelectTime(Math.max(start, Math.min(end, numeric)));
              }
            }
          }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="currentColor"
            className="text-zinc-200 dark:text-zinc-800"
          />
          <XAxis
            dataKey="t"
            type="number"
            domain={[start, end]}
            tickFormatter={(val) => formatAxisTick(Number(val), spanMs)}
            tick={{ fontSize: 11, fill: "#71717a" }}
            minTickGap={32}
          />
          <YAxis
            allowDecimals={false}
            tickFormatter={(val) => formatNumber(Number(val))}
            tick={{ fontSize: 11, fill: "#71717a" }}
            width={42}
          />
          <Tooltip
            labelFormatter={(label) => formatDateTime(Number(label))}
            formatter={(value, name) => {
              const opt = options.find((o) => o.id === String(name));
              const num = typeof value === "number" ? value : Number(value ?? 0);
              return [
                `${formatNumber(num)} Stimmen`,
                opt?.label ?? String(name),
              ];
            }}
            contentStyle={{
              borderRadius: "0.75rem",
              borderColor: "#e4e4e7",
              fontSize: "12px",
            }}
          />
          {options.map((opt) => (
            <Area
              key={opt.id}
              type="monotone"
              dataKey={opt.id}
              name={opt.id}
              stroke={opt.color}
              strokeWidth={2}
              fill={opt.color}
              fillOpacity={0.15}
              isAnimationActive={false}
            />
          ))}
          <ReferenceLine
            x={currentTime}
            stroke="#a855f7"
            strokeWidth={2}
            strokeDasharray="4 2"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
