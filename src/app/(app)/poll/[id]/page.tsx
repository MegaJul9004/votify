import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isValidUuid } from "@/lib/poll-utils";
import { PollDetail } from "@/components/poll/PollDetail";
import type { VoterEntry } from "@/components/poll/VoterList";
import { AdSlot } from "@/components/ads/AdSlot";
import { Card, CardContent } from "@/components/ui/Card";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!isSupabaseConfigured() || !isValidUuid(id)) {
    return { title: "Voting" };
  }

  const supabase = await createClient();
  if (!supabase) return { title: "Voting" };

  const { data: poll } = await supabase
    .from("polls")
    .select("title")
    .eq("id", id)
    .maybeSingle();

  return {
    title: poll?.title ?? "Voting",
  };
}

export default async function PollDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isValidUuid(id)) {
    notFound();
  }

  if (!isSupabaseConfigured()) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Voting-Ansicht
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Supabase ist noch nicht konfiguriert. Trage deine Zugangsdaten in{" "}
            <code className="font-mono">.env.local</code> ein, um Votings zu laden.
          </p>
          <Link
            href="/"
            className="inline-block text-sm font-medium text-violet-600 hover:underline dark:text-violet-400"
          >
            Zurück zum Dashboard
          </Link>
        </CardContent>
      </Card>
    );
  }

  const supabase = await createClient();
  if (!supabase) notFound();

  const { data: poll } = await supabase
    .from("polls")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!poll) {
    notFound();
  }

  const [
    { data: creatorProfile },
    { data: optionsData },
    { data: resultsData },
    { data: authData },
    { data: appSettingsData },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, display_name")
      .eq("id", poll.creator_id)
      .maybeSingle(),
    supabase
      .from("poll_options")
      .select("*")
      .eq("poll_id", poll.id)
      .order("position", { ascending: true }),
    supabase.rpc("get_poll_results", { p_poll_id: poll.id }),
    supabase.auth.getUser(),
    supabase.rpc("get_public_app_settings"),
  ]);

  const settingsRow = Array.isArray(appSettingsData) ? appSettingsData[0] : null;
  const guestVotingEnabled = settingsRow
    ? Boolean(settingsRow.guest_voting_enabled)
    : true;

  const user = authData.user;
  let myVote: string | null = null;
  let defaultShowName = true;
  let adsEnabled = false;
  let friendVotes: VoterEntry[] = [];

  if (user) {
    const [{ data: voteOptionId }, { data: userProfile }, { data: friendVotesData }] =
      await Promise.all([
        supabase.rpc("get_my_vote", { p_poll_id: poll.id }),
        supabase
          .from("profiles")
          .select("show_name_default, ads_enabled")
          .eq("id", user.id)
          .maybeSingle(),
        supabase.rpc("get_poll_friend_votes", { p_poll_id: poll.id }),
      ]);
    myVote = voteOptionId ?? null;
    defaultShowName = userProfile?.show_name_default ?? true;
    adsEnabled = userProfile?.ads_enabled ?? false;
    friendVotes = (friendVotesData ?? []) as VoterEntry[];
  }

  let voters: VoterEntry[] = [];
  if (poll.voter_list_public) {
    const { data: votersData } = await supabase.rpc("get_poll_voters", {
      p_poll_id: poll.id,
    });
    voters = (votersData ?? []) as VoterEntry[];
  }

  return (
    <div className="flex flex-col gap-6">
      <PollDetail
        poll={poll}
        creator={
          creatorProfile ?? {
            id: poll.creator_id,
            username: "user",
            display_name: null,
          }
        }
        options={optionsData ?? []}
        initialResults={(resultsData ?? []).map((r) => ({
          option_id: r.option_id,
          vote_count: Number(r.vote_count ?? 0),
        }))}
        initialMyVote={myVote}
        initialVoters={voters}
        friendVotes={friendVotes}
        currentUser={user ? { id: user.id } : null}
        defaultShowName={defaultShowName}
        guestVotingEnabled={guestVotingEnabled}
      />

      {adsEnabled && <AdSlot />}
    </div>
  );
}
