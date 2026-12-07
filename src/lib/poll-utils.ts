export const OPTION_COLORS = [
  "#8b5cf6",
  "#d946ef",
  "#f59e0b",
  "#10b981",
  "#0ea5e9",
  "#f43f5e",
  "#84cc16",
  "#f97316",
  "#06b6d4",
  "#6366f1",
] as const;

export function getOptionColor(index: number): string {
  return OPTION_COLORS[Math.abs(index) % OPTION_COLORS.length];
}

export type PollStatus = "endless" | "active" | "ended";

export function getPollStatus(
  endsAt: string | null,
  now: number = Date.now(),
): PollStatus {
  if (!endsAt) return "endless";
  const endMs = new Date(endsAt).getTime();
  if (Number.isNaN(endMs)) return "endless";
  return endMs > now ? "active" : "ended";
}

export function formatCountdown(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(clamped / 86400);
  const hours = Math.floor((clamped % 86400) / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;

  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");

  if (days > 0) {
    return `${days} T ${hh}:${mm}:${ss}`;
  }
  return `${hh}:${mm}:${ss}`;
}

const deNumberFormatter = new Intl.NumberFormat("de-DE");

export function formatNumber(n: number): string {
  return deNumberFormatter.format(n);
}

export function formatPercent(value: number, total: number): string {
  if (total <= 0) return "0 %";
  return `${Math.round((value / total) * 100)} %`;
}

const deDateTimeFormatter = new Intl.DateTimeFormat("de-DE", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export function formatDateTime(ms: number): string {
  return deDateTimeFormatter.format(new Date(ms));
}

const deShortDateFormatter = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatShortDateTime(isoOrMs: string | number): string {
  const date = typeof isoOrMs === "number" ? new Date(isoOrMs) : new Date(isoOrMs);
  return deShortDateFormatter.format(date);
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 60) return "gerade eben";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `vor ${mins} Min.`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `vor ${hours} Std.`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `vor ${days} T.`;
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  }).format(new Date(iso));
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}
