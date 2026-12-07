export interface TimelineRow {
  option_id: string;
  created_at: string;
}

export type TimelineMap = Record<string, number[]>;

export function buildTimeline(
  rows: TimelineRow[],
  optionIds: string[],
): TimelineMap {
  const map: TimelineMap = {};
  for (const id of optionIds) {
    map[id] = [];
  }
  for (const row of rows) {
    const ms = new Date(row.created_at).getTime();
    if (Number.isNaN(ms)) continue;
    if (!map[row.option_id]) {
      map[row.option_id] = [];
    }
    map[row.option_id].push(ms);
  }
  for (const id of Object.keys(map)) {
    map[id].sort((a, b) => a - b);
  }
  return map;
}

function upperBound(sorted: number[], target: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] <= target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

function lowerBound(sorted: number[], target: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] < target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

export function countsAt(
  timeline: TimelineMap,
  t: number,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [optionId, timestamps] of Object.entries(timeline)) {
    result[optionId] = upperBound(timestamps, t);
  }
  return result;
}

export function countsBetween(
  timeline: TimelineMap,
  from: number,
  to: number,
): Record<string, number> {
  const result: Record<string, number> = {};
  const loT = Math.min(from, to);
  const hiT = Math.max(from, to);
  for (const [optionId, timestamps] of Object.entries(timeline)) {
    result[optionId] = Math.max(
      0,
      upperBound(timestamps, hiT) - lowerBound(timestamps, loT),
    );
  }
  return result;
}

export interface TimelineSamplePoint {
  t: number;
  [optionId: string]: number;
}

export function sampleSeries(
  timeline: TimelineMap,
  optionIds: string[],
  start: number,
  end: number,
  n: number = 200,
): TimelineSamplePoint[] {
  const safeEnd = Math.max(start + 1000, end);
  const steps = Math.max(2, n);
  const points: TimelineSamplePoint[] = [];

  for (let i = 0; i < steps; i++) {
    const ratio = i / (steps - 1);
    const t = Math.round(start + (safeEnd - start) * ratio);
    const point: TimelineSamplePoint = { t };
    for (const optionId of optionIds) {
      const timestamps = timeline[optionId] ?? [];
      point[optionId] = upperBound(timestamps, t);
    }
    points.push(point);
  }

  return points;
}

export function toLocalInputValue(ms: number): string {
  const d = new Date(ms);
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInputValue(str: string): number | null {
  if (!str) return null;
  const ms = new Date(str).getTime();
  return Number.isNaN(ms) ? null : ms;
}
