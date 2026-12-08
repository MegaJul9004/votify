import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldBan } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  AdminDashboard,
  type AdminFeedbackItem,
  type AdminPollItem,
  type AdminStats,
} from "@/components/admin/AdminDashboard";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Admin-Dashboard",
};

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Admin-Dashboard
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Supabase ist noch nicht konfiguriert.
          </p>
        </CardContent>
      </Card>
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect("/login?next=/admin");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  const { data: isAdmin, error: claimError } = await supabase.rpc("claim_admin");

  if (claimError || !isAdmin) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <ShieldBan className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
              403 – Zugriff verweigert
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Dieser Bereich ist ausschließlich für den Seiten-Administrator
              zugänglich.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:from-violet-500 hover:to-fuchsia-500"
          >
            Zurück zum Dashboard
          </Link>
        </CardContent>
      </Card>
    );
  }

  const [
    { data: settingsData },
    { data: statsData },
    { data: pollsData },
    { data: feedbackData },
  ] = await Promise.all([
    supabase.rpc("get_public_app_settings"),
    supabase.rpc("admin_get_dashboard_stats"),
    supabase.rpc("admin_list_polls", { p_limit: 100 }),
    supabase.rpc("admin_list_feedback", { p_limit: 100 }),
  ]);

  const settingsRow = Array.isArray(settingsData) ? settingsData[0] : null;
  const statsRow = Array.isArray(statsData) ? statsData[0] : null;

  const stats: AdminStats = {
    total_users: Number(statsRow?.total_users ?? 0),
    total_polls: Number(statsRow?.total_polls ?? 0),
    active_polls: Number(statsRow?.active_polls ?? 0),
    total_votes: Number(statsRow?.total_votes ?? 0),
    total_comments: Number(statsRow?.total_comments ?? 0),
    total_feedback: Number(statsRow?.total_feedback ?? 0),
  };

  const polls: AdminPollItem[] = (pollsData ?? []).map((p) => ({
    ...p,
    total_votes: Number(p.total_votes ?? 0),
    comment_count: Number(p.comment_count ?? 0),
  }));

  const feedback: AdminFeedbackItem[] = (feedbackData ?? []).map((f) => ({
    ...f,
  }));

  return (
    <AdminDashboard
      initialShowCreditsNav={Boolean(settingsRow?.show_credits_nav)}
      initialGuestVotingEnabled={
        settingsRow ? Boolean(settingsRow.guest_voting_enabled) : true
      }
      initialAnnouncement={settingsRow?.announcement_text ?? ""}
      initialStats={stats}
      initialPolls={polls}
      initialFeedback={feedback}
    />
  );
}
