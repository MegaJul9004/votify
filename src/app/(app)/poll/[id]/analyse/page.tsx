import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isValidUuid } from "@/lib/poll-utils";
import { TimeTravelAnalysis } from "@/components/analysis/TimeTravelAnalysis";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Detail-Analyse & Zeitreise",
};

export default async function PollAnalysePage({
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
            Detail-Analyse & Zeitreise
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Supabase ist noch nicht konfiguriert. Hinterlege deine Zugangsdaten in{" "}
            <code className="font-mono">.env.local</code>, um den Stimmverlauf zu
            analysieren.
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

  const [{ data: optionsData }, { data: timelineData }] = await Promise.all([
    supabase
      .from("poll_options")
      .select("*")
      .eq("poll_id", poll.id)
      .order("position", { ascending: true }),
    supabase.rpc("get_poll_vote_timeline", { p_poll_id: poll.id }),
  ]);

  return (
    <TimeTravelAnalysis
      poll={poll}
      options={optionsData ?? []}
      timelineRows={(timelineData ?? []).map((row) => ({
        option_id: row.option_id,
        created_at: row.created_at,
      }))}
      serverNow={Date.now()}
    />
  );
}
