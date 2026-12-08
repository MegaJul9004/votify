import type { Metadata } from "next";
import Link from "next/link";
import { Flame, Newspaper, TrendingUp, UserPlus, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { FeedOption, FeedPoll } from "@/types/database";
import { PollCard } from "@/components/poll/PollCard";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "News & Highlights",
};

function hydrateFeed(rows: unknown): FeedPoll[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    description: row.description ?? null,
    cover_image_url: row.cover_image_url ?? null,
    ends_at: row.ends_at ?? null,
    voter_list_public: Boolean(row.voter_list_public),
    allow_custom_answers: Boolean(row.allow_custom_answers),
    created_at: String(row.created_at),
    creator_id: String(row.creator_id),
    creator_username: String(row.creator_username),
    creator_display_name: row.creator_display_name ?? null,
    total_votes: Number(row.total_votes ?? 0),
    recent_votes: Number(row.recent_votes ?? 0),
    comment_count: Number(row.comment_count ?? 0),
    options: Array.isArray(row.options) ? (row.options as FeedOption[]) : [],
  }));
}

export default async function NewsPage() {
  const configured = isSupabaseConfigured();
  let hotPolls: FeedPoll[] = [];
  let trendingPolls: FeedPoll[] = [];
  let friendPolls: FeedPoll[] = [];
  let pendingRequestsCount = 0;
  let isLoggedIn = false;

  if (configured) {
    const supabase = await createClient();
    if (supabase) {
      const [{ data: authData }, { data: hotData }, { data: trendData }] =
        await Promise.all([
          supabase.auth.getUser(),
          supabase.rpc("get_poll_feed", { p_sort: "hot", p_limit: 4, p_offset: 0 }),
          supabase.rpc("get_poll_feed", {
            p_sort: "trending",
            p_limit: 4,
            p_offset: 0,
          }),
        ]);

      hotPolls = hydrateFeed(hotData);
      trendingPolls = hydrateFeed(trendData);

      const user = authData.user;
      if (user) {
        isLoggedIn = true;
        const [{ data: friendFeed }, { count: reqCount }] = await Promise.all([
          supabase.rpc("get_poll_feed", {
            p_sort: "friends",
            p_limit: 4,
            p_offset: 0,
          }),
          supabase
            .from("friendships")
            .select("*", { count: "exact", head: true })
            .eq("addressee_id", user.id)
            .eq("status", "pending"),
        ]);
        friendPolls = hydrateFeed(friendFeed);
        pendingRequestsCount = reqCount ?? 0;
      }
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
            <Newspaper className="h-3.5 w-3.5" />
            <span>Highlights & Netzwerk</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Votify News
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Aktuelle Trends, heiße Debatten und Aktivitäten aus deinem Freundeskreis.
          </p>
        </div>
      </div>

      {isLoggedIn && pendingRequestsCount > 0 && (
        <Link
          href="/social"
          className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 px-4 py-3 text-sm transition hover:bg-violet-100/70 dark:border-violet-800/50 dark:bg-violet-950/30"
        >
          <span className="inline-flex items-center gap-2 font-medium text-violet-900 dark:text-violet-200">
            <UserPlus className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <span>
              Du hast <strong>{pendingRequestsCount}</strong> offene
              Freundschaftsanfrage{pendingRequestsCount > 1 ? "n" : ""}!
            </span>
          </span>
          <span className="text-xs font-semibold text-violet-700 dark:text-violet-300">
            Ansehen →
          </span>
        </Link>
      )}

      {/* Hot Polls */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            <Flame className="h-5 w-5 text-fuchsia-600 dark:text-fuchsia-400" />
            <span>Gerade heiß diskutiert</span>
          </h2>
          <Link
            href="/?sort=hot"
            className="text-xs font-medium text-violet-600 hover:underline dark:text-violet-400"
          >
            Alle ansehen →
          </Link>
        </div>

        {hotPolls.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2">
            {hotPolls.map((poll) => (
              <PollCard key={poll.id} poll={poll} />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="p-6 text-sm text-zinc-500">
              Noch keine aktuellen Aktivitäten vorhanden.
            </CardContent>
          </Card>
        )}
      </section>

      {/* Network Activity */}
      {isLoggedIn && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              <Users className="h-5 w-5 text-violet-600 dark:text-violet-400" />
              <span>Aus deinem Freundeskreis</span>
            </h2>
            <Link
              href="/?sort=friends"
              className="text-xs font-medium text-violet-600 hover:underline dark:text-violet-400"
            >
              Alle ansehen →
            </Link>
          </div>

          {friendPolls.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2">
              {friendPolls.map((poll) => (
                <PollCard key={poll.id} poll={poll} />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-zinc-500">
                Noch keine öffentlichen Abstimmungen deiner Freunde.{" "}
                <Link
                  href="/social"
                  className="font-medium text-violet-600 hover:underline dark:text-violet-400"
                >
                  Freunde hinzufügen
                </Link>
              </CardContent>
            </Card>
          )}
        </section>
      )}

      {/* Trending Polls */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            <TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <span>Angesagte Trends</span>
          </h2>
          <Link
            href="/?sort=trending"
            className="text-xs font-medium text-violet-600 hover:underline dark:text-violet-400"
          >
            Alle ansehen →
          </Link>
        </div>

        {trendingPolls.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2">
            {trendingPolls.map((poll) => (
              <PollCard key={poll.id} poll={poll} />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="p-6 text-sm text-zinc-500">
              Noch keine Trend-Votings vorhanden.
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
