"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarRange,
  Clock,
  Flag,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from "lucide-react";
import type { Poll, PollOption } from "@/types/database";
import {
  formatDateTime,
  formatNumber,
  formatPercent,
  getOptionColor,
} from "@/lib/poll-utils";
import {
  buildTimeline,
  countsAt,
  countsBetween,
  fromLocalInputValue,
  sampleSeries,
  toLocalInputValue,
  type TimelineRow,
} from "@/lib/timeline";
import { DonutChart } from "@/components/charts/DonutChart";
import { HistoryChart } from "@/components/analysis/HistoryChart";
import { StatusBadge } from "@/components/poll/StatusBadge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { cn } from "@/lib/utils";

interface TimeTravelAnalysisProps {
  poll: Poll;
  options: PollOption[];
  timelineRows: TimelineRow[];
  serverNow: number;
}

const SPEEDS = [1, 2, 5, 10] as const;

export function TimeTravelAnalysis({
  poll,
  options,
  timelineRows,
  serverNow,
}: TimeTravelAnalysisProps) {
  const sortedOptions = useMemo(
    () => [...options].sort((a, b) => a.position - b.position),
    [options],
  );
  const optionIds = useMemo(
    () => sortedOptions.map((o) => o.id),
    [sortedOptions],
  );

  const start = useMemo(
    () => new Date(poll.created_at).getTime(),
    [poll.created_at],
  );

  const end = useMemo(() => {
    const endsMs = poll.ends_at ? new Date(poll.ends_at).getTime() : null;
    const rawEnd =
      endsMs !== null && !Number.isNaN(endsMs) && endsMs < serverNow
        ? endsMs
        : serverNow;
    return Math.max(start + 1000, rawEnd);
  }, [poll.ends_at, serverNow, start]);

  const timeline = useMemo(
    () => buildTimeline(timelineRows, optionIds),
    [timelineRows, optionIds],
  );

  const series = useMemo(
    () => sampleSeries(timeline, optionIds, start, end, 200),
    [timeline, optionIds, start, end],
  );

  const [currentTime, setCurrentTime] = useState<number>(end);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [startPoint, setStartPoint] = useState<number>(start);
  const [mode, setMode] = useState<"percent" | "absolute">("percent");

  const [rangeFrom, setRangeFrom] = useState<number>(start);
  const [rangeTo, setRangeTo] = useState<number>(end);

  const lastFrameRef = useRef<number | null>(null);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    if (!playing) {
      lastFrameRef.current = null;
      return;
    }

    let rafId: number;
    const step = (nowPerf: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = nowPerf;
      }
      const dt = Math.min(100, nowPerf - lastFrameRef.current);
      lastFrameRef.current = nowPerf;

      let reachedEnd = false;
      setCurrentTime((prev) => {
        const delta = ((end - start) / 30000) * dt * speedRef.current;
        const next = prev + delta;
        if (next >= end) {
          reachedEnd = true;
          return end;
        }
        return next;
      });

      if (reachedEnd) {
        setPlaying(false);
        return;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [playing, start, end]);

  const currentCounts = useMemo(
    () => countsAt(timeline, currentTime),
    [timeline, currentTime],
  );
  const currentTotal = Object.values(currentCounts).reduce((a, b) => a + b, 0);

  const chartOptions = useMemo(
    () =>
      sortedOptions.map((opt, idx) => ({
        id: opt.id,
        label: opt.label,
        color: getOptionColor(idx),
      })),
    [sortedOptions],
  );

  const donutSegments = useMemo(
    () =>
      sortedOptions.map((opt, idx) => ({
        id: opt.id,
        label: opt.label,
        value: currentCounts[opt.id] ?? 0,
        color: getOptionColor(idx),
      })),
    [sortedOptions, currentCounts],
  );

  const spanCounts = useMemo(
    () => countsBetween(timeline, rangeFrom, rangeTo),
    [timeline, rangeFrom, rangeTo],
  );
  const spanTotal = Object.values(spanCounts).reduce((a, b) => a + b, 0);
  const cumulativeAtTo = useMemo(
    () => countsAt(timeline, Math.max(rangeFrom, rangeTo)),
    [timeline, rangeFrom, rangeTo],
  );

  const progressPct = Math.round(
    ((currentTime - start) / Math.max(1, end - start)) * 100,
  );
  const sliderStep = Math.max(1000, Math.floor((end - start) / 1000));

  function handlePlayPause() {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (currentTime >= end - 50) {
      setCurrentTime(startPoint);
    }
    setPlaying(true);
  }

  function clampToSpan(ms: number): number {
    return Math.max(start, Math.min(end, ms));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/poll/${poll.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Zurück zum Voting</span>
        </Link>
        <StatusBadge endsAt={poll.ends_at} />
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
          {poll.title}
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Detail-Analyse & kontrollierbare Zeitreise-Animation ({formatNumber(timelineRows.length)} Stimmen insgesamt)
        </p>
      </div>

      {/* Live Date/Time Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 p-5 text-white shadow-lg shadow-violet-500/20">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-100">
            <Clock className="h-3.5 w-3.5" />
            <span>Aktueller Zeitreise-Stand</span>
          </span>
          <p className="font-mono text-xl font-bold tracking-tight tabular-nums sm:text-2xl">
            {formatDateTime(currentTime)}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-xs text-violet-100">Stimmen bis hier</p>
            <p className="text-xl font-bold tabular-nums">
              {formatNumber(currentTotal)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/15 px-3.5 py-2 text-center backdrop-blur-xs">
            <p className="text-[11px] text-violet-100">Fortschritt</p>
            <p className="text-base font-bold tabular-nums">{progressPct}%</p>
          </div>
        </div>
      </div>

      {/* Synced Donut + Legend & Area History Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Stand zum Zeitpunkt</CardTitle>
              <button
                type="button"
                onClick={() =>
                  setMode((m) => (m === "percent" ? "absolute" : "percent"))
                }
                className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 cursor-pointer dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {mode === "percent" ? "% anzeigen" : "Stimmen anzeigen"}
              </button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-5 pt-2">
            <div
              onClick={() =>
                setMode((m) => (m === "percent" ? "absolute" : "percent"))
              }
              className="cursor-pointer select-none"
              title="Klicken zum Umschalten (% / Stimmen)"
            >
              <DonutChart
                segments={donutSegments}
                size={190}
                thickness={22}
                mode={mode}
              />
            </div>

            <div className="w-full space-y-2">
              {donutSegments.map((seg) => (
                <div
                  key={seg.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/70 bg-zinc-50/70 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/50"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                      {seg.label}
                    </span>
                  </div>
                  <span className="shrink-0 font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                    {mode === "percent"
                      ? formatPercent(seg.value, currentTotal)
                      : formatNumber(seg.value)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Zeitlicher Verlauf</CardTitle>
            <CardDescription>
              Kumulierte Stimmen pro Option · Klicke in den Graphen, um zu einem
              Zeitpunkt zu springen.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {timelineRows.length === 0 ? (
              <div className="flex h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 text-center dark:border-zinc-800">
                <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  Noch keine Stimmen für einen Verlauf vorhanden.
                </p>
              </div>
            ) : (
              <HistoryChart
                data={series}
                options={chartOptions}
                start={start}
                end={end}
                currentTime={currentTime}
                onSelectTime={(t) => {
                  setPlaying(false);
                  setCurrentTime(t);
                }}
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Scrubber & Playback Controls */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Zeitreise-Steuerung</CardTitle>
          <CardDescription>
            1x = gesamter Verlauf in 30 Sekunden
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {/* Scrubber */}
          <div className="space-y-2">
            <input
              type="range"
              aria-label="Zeitpunkt im Verlauf"
              min={start}
              max={end}
              step={sliderStep}
              value={Math.min(end, Math.max(start, currentTime))}
              onChange={(e) => {
                setPlaying(false);
                setCurrentTime(Number(e.target.value));
              }}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-zinc-200 accent-violet-600 dark:bg-zinc-800"
            />
            <div className="flex justify-between text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
              <span>{formatDateTime(start)}</span>
              <span>{formatDateTime(end)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setPlaying(false);
                  setCurrentTime(start);
                }}
              >
                <SkipBack className="h-4 w-4" />
                <span>Zum Start</span>
              </Button>

              <Button type="button" size="sm" onClick={handlePlayPause}>
                {playing ? (
                  <>
                    <Pause className="h-4 w-4" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    <span>Abspielen</span>
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setPlaying(false);
                  setCurrentTime(end);
                }}
              >
                <SkipForward className="h-4 w-4" />
                <span>Zum Ende</span>
              </Button>
            </div>

            {/* Speed selector */}
            <div
              role="group"
              aria-label="Abspielgeschwindigkeit"
              className="inline-flex rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-950"
            >
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer",
                    speed === s
                      ? "bg-white text-violet-700 shadow-2xs dark:bg-zinc-800 dark:text-violet-300"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
                  )}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          {/* Startpunkt festlegen */}
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="start-point-input"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                <Flag className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                <span>Startpunkt festlegen</span>
              </label>
              <input
                id="start-point-input"
                type="datetime-local"
                value={toLocalInputValue(startPoint)}
                min={toLocalInputValue(start)}
                max={toLocalInputValue(end)}
                onChange={(e) => {
                  const parsed = fromLocalInputValue(e.target.value);
                  if (parsed !== null) setStartPoint(clampToSpan(parsed));
                }}
                className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setCurrentTime(startPoint);
                setPlaying(true);
              }}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Ab hier abspielen</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setStartPoint(currentTime)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Aktuelle Position als Startpunkt</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Exact Timestamp & Time-Range Analysis */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarRange className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
            <CardTitle className="text-base">
              Zeitpunkt & Zeitspanne analysieren
            </CardTitle>
          </div>
          <CardDescription>
            Springe auf einen exakten Zeitpunkt oder werte alle Stimmen in einer
            gewählten Zeitspanne aus.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {/* Exact Zeitpunkt */}
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="exact-time-input"
                className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Exakter Zeitpunkt
              </label>
              <input
                id="exact-time-input"
                type="datetime-local"
                value={toLocalInputValue(currentTime)}
                min={toLocalInputValue(start)}
                max={toLocalInputValue(end)}
                onChange={(e) => {
                  const parsed = fromLocalInputValue(e.target.value);
                  if (parsed !== null) {
                    setPlaying(false);
                    setCurrentTime(clampToSpan(parsed));
                  }
                }}
                className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="border-t border-zinc-200/80 pt-4 dark:border-zinc-800">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="range-from"
                    className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                  >
                    Von
                  </label>
                  <input
                    id="range-from"
                    type="datetime-local"
                    value={toLocalInputValue(rangeFrom)}
                    min={toLocalInputValue(start)}
                    max={toLocalInputValue(end)}
                    onChange={(e) => {
                      const parsed = fromLocalInputValue(e.target.value);
                      if (parsed !== null) setRangeFrom(clampToSpan(parsed));
                    }}
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="range-to"
                    className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                  >
                    Bis
                  </label>
                  <input
                    id="range-to"
                    type="datetime-local"
                    value={toLocalInputValue(rangeTo)}
                    min={toLocalInputValue(start)}
                    max={toLocalInputValue(end)}
                    onChange={(e) => {
                      const parsed = fromLocalInputValue(e.target.value);
                      if (parsed !== null) setRangeTo(clampToSpan(parsed));
                    }}
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setRangeFrom(clampToSpan(end - 60 * 60 * 1000));
                    setRangeTo(end);
                  }}
                >
                  Letzte Stunde
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setRangeFrom(clampToSpan(end - 24 * 60 * 60 * 1000));
                    setRangeTo(end);
                  }}
                >
                  Letzte 24 h
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setRangeFrom(start);
                    setRangeTo(end);
                  }}
                >
                  Gesamter Zeitraum
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 dark:border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 text-zinc-500 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Option</th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Stimmen im Zeitraum
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Anteil im Zeitraum
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Gesamtstand bis „Bis“
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
                  {sortedOptions.map((opt, idx) => {
                    const color = getOptionColor(idx);
                    const inSpan = spanCounts[opt.id] ?? 0;
                    const atTo = cumulativeAtTo[opt.id] ?? 0;
                    return (
                      <tr key={opt.id}>
                        <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span>{opt.label}</span>
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                          {formatNumber(inSpan)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-zinc-600 tabular-nums dark:text-zinc-400">
                          {formatPercent(inSpan, spanTotal)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                          {formatNumber(atTo)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
