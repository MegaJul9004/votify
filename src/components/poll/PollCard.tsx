"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BarChart3, MessageSquare, Users } from "lucide-react";
import type { FeedPoll } from "@/types/database";
import {
  formatNumber,
  formatPercent,
  getOptionColor,
} from "@/lib/poll-utils";
import { useLongPress } from "@/hooks/useLongPress";
import { DonutChart } from "@/components/charts/DonutChart";
import { StatusBadge } from "@/components/poll/StatusBadge";
import { Card, CardContent } from "@/components/ui/Card";

interface PollCardProps {
  poll: FeedPoll;
}

export function PollCard({ poll }: PollCardProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"percent" | "absolute">("percent");

  const { handlers, progress } = useLongPress({
    delay: 600,
    onClick: () => setMode((m) => (m === "percent" ? "absolute" : "percent")),
    onLongPress: () => router.push(`/poll/${poll.id}/analyse`),
  });

  const sortedOptions = [...poll.options].sort(
    (a, b) => a.position - b.position,
  );

  const segments = sortedOptions.map((opt, idx) => ({
    id: opt.id,
    label: opt.label,
    value: Number(opt.vote_count ?? 0),
    color: getOptionColor(idx),
  }));

  const topThree = [...segments]
    .sort((a, b) => b.value - a.value)
    .slice(0, 3);

  const creatorLabel =
    poll.creator_display_name?.trim() || `@${poll.creator_username}`;

  return (
    <Card className="flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      {poll.cover_image_url && (
        <Link href={`/poll/${poll.id}`} className="block overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={poll.cover_image_url}
            alt={poll.title}
            className="h-44 w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
          />
        </Link>
      )}

      <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge endsAt={poll.ends_at} />
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              von {creatorLabel}
            </span>
          </div>

          <Link
            href={`/poll/${poll.id}`}
            className="block text-base font-semibold leading-snug text-zinc-900 transition-colors hover:text-violet-600 dark:text-zinc-50 dark:hover:text-violet-400"
          >
            {poll.title}
          </Link>
        </div>

        {/* Interactive mini Donut + top 3 legend */}
        <div
          {...handlers}
          style={{ touchAction: "manipulation" }}
          title="Kurz tippen: % / Stimmen umschalten · Gedrückt halten: Analyse"
          className="flex cursor-pointer items-center gap-4 rounded-2xl border border-zinc-200/70 bg-zinc-50/70 p-3 select-none transition-colors hover:bg-zinc-100/70 dark:border-zinc-800/80 dark:bg-zinc-950/50 dark:hover:bg-zinc-900/70"
        >
          <DonutChart
            segments={segments}
            size={96}
            thickness={14}
            mode={mode}
            progress={progress}
          />

          <div className="min-w-0 flex-1 space-y-1.5">
            {topThree.map((seg) => (
              <div
                key={seg.id}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate font-medium text-zinc-700 dark:text-zinc-300">
                    {seg.label}
                  </span>
                </div>
                <span className="shrink-0 font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                  {mode === "percent"
                    ? formatPercent(seg.value, poll.total_votes)
                    : formatNumber(seg.value)}
                </span>
              </div>
            ))}
            {segments.length > 3 && (
              <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                + {segments.length - 3} weitere Optionen
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800/80">
          <div className="flex items-center gap-3 text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Users className="h-3.5 w-3.5" />
              {formatNumber(poll.total_votes)}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <MessageSquare className="h-3.5 w-3.5" />
              {formatNumber(poll.comment_count)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/poll/${poll.id}/analyse`}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <BarChart3 className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              <span>Analyse</span>
            </Link>
            <Link
              href={`/poll/${poll.id}`}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition hover:from-violet-500 hover:to-fuchsia-500"
            >
              <span>Abstimmen</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
