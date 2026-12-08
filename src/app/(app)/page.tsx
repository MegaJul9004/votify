import { Fragment } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Flame, PlusCircle, Sparkles, TrendingUp, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { FeedOption, FeedPoll } from "@/types/database";
import { PollCard } from "@/components/poll/PollCard";
import { AdSlot } from "@/components/ads/AdSlot";
import { SupportAdsHint } from "@/components/ads/SupportAdsHint";
import { Card, CardContent } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard",
};

type SortMode = "new" | "hot" | "trending" | "friends";

const SORT_TABS: {
  key: SortMode;
  label: string;
  subtitle: string;
  icon: typeof Sparkles;
}[] = [
  {
    key: "new",
    label: "Neueste",
    subtitle: "Chronologisch nach Erstellungsdatum",
    icon: Sparkles,
  },
  {
    key: "hot",
    label: "Heißeste",
    subtitle: "Meiste Stimmen & Interaktionen in den letzten Stunden",
    icon: Flame,
  },
  {
    key: "trending",
    label: "Angesagteste",
    subtitle: "Höchste Gesamtaktivität aus Stimmen & Kommentaren im Trend",
    icon: TrendingUp,
  },
  {
    key: "friends",
    label: "Von Freunden abgestimmt",
    subtitle: "Abstimmungen, an denen deine Freunde teilgenommen haben",
    icon: Users,
  },
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string }>;
}) {
  const params = await searchParams;
  const sort: SortMode =
    params.sort === "hot" ||
    params.sort === "trending" ||
    params.sort === "friends"
      ? params.sort
      : "new";
  const activeTab = SORT_TABS.find((t) => t.key === sort) ?? SORT_TABS[0];

  const configured = isSupabaseConfigured();
  let isLoggedIn = false;
  let adsEnabled = false;
  let polls: FeedPoll[] = [];

  if (configured) {
    const supabase = await createClient();
    if (supabase) {
      const [{ data: authData }, { data: feedData }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.rpc("get_poll_feed", { p_sort: sort, p_limit: 30, p_offset: 0 }),
      ]);

      const user = authData.user;
      if (user) {
        isLoggedIn = true;
        const { data: profile } = await supabase
          .from("profiles")
          .select("ads_enabled")
          .eq("id", user.id)
          .maybeSingle();
        adsEnabled = profile?.ads_enabled ?? false;
      }

      if (Array.isArray(feedData)) {
        polls = feedData.map((row) => ({
          id: row.id,
          title: row.title,
          description: row.description,
          cover_image_url: row.cover_image_url,
          ends_at: row.ends_at,
          voter_list_public: row.voter_list_public,
          allow_custom_answers: row.allow_custom_answers,
          created_at: row.created_at,
          creator_id: row.creator_id,
          creator_username: row.creator_username,
          creator_display_name: row.creator_display_name,
          total_votes: Number(row.total_votes ?? 0),
          recent_votes: Number(row.recent_votes ?? 0),
          comment_count: Number(row.comment_count ?? 0),
          options: Array.isArray(row.options)
            ? (row.options as unknown as FeedOption[])
            : [],
        }));
      }
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Compact Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-200/70 bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 p-6 text-white shadow-lg shadow-violet-500/20 sm:p-7 dark:border-violet-800/40">
        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Entdecken & Abstimmen
            </h1>
            <p className="max-w-xl text-sm text-violet-100">
              Stimme ab, verfolge Ergebnisse in Echtzeit und analysiere jeden
              Meinungstrend in der Zeitreise.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1 sm:pt-0">
            <Link
              href="/create"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-violet-700 shadow-sm transition hover:bg-violet-50"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Voting erstellen</span>
            </Link>
            {!isLoggedIn && (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                <span>Anmelden</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {isLoggedIn && !adsEnabled && <SupportAdsHint />}

      {/* Sort Tabs */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {SORT_TABS.map(({ key, label, icon: Icon }) => {
            const active = key === sort;
            return (
              <Link
                key={key}
                href={key === "new" ? "/" : `/?sort=${key}`}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all",
                  active
                    ? "bg-zinc-900 text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-900"
                    : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800",
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {activeTab.subtitle} · Tipp: Diagramm tippen für % ↔ Stimmen, gedrückt
          halten für Analyse.
        </p>
      </div>

      {/* Feed */}
      {polls.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2">
          {polls.map((poll, index) => (
            <Fragment key={poll.id}>
              <PollCard poll={poll} />
              {adsEnabled && (index + 1) % 4 === 0 && (
                <div className="md:col-span-2">
                  <AdSlot />
                </div>
              )}
            </Fragment>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
              <Flame className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {configured
                  ? "Noch keine Votings vorhanden"
                  : "Noch keine Votings geladen"}
              </h2>
              <p className="max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                {configured
                  ? "Starte das allererste Voting und lade andere zum Abstimmen ein!"
                  : "Konfiguriere Supabase in .env.local, um echte Abstimmungen zu laden und zu erstellen."}
              </p>
            </div>
            <Link
              href="/create"
              className="mt-1 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:from-violet-500 hover:to-fuchsia-500"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Erstes Voting erstellen</span>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
