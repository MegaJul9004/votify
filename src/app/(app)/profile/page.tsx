import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  SettingsForm,
  type BlockedUserEntry,
} from "@/components/profile/SettingsForm";

export const metadata: Metadata = {
  title: "Profil & Einstellungen",
};

export default async function ProfilePage() {
  if (!isSupabaseConfigured()) {
    return (
      <SettingsForm
        username="demo_user"
        email="demo@votify.app"
        initialDisplayName="Demo-Nutzer"
        initialShowNameDefault={true}
        initialAdsEnabled={false}
        initialDmPrivacy="everyone"
        initialPushEnabled={false}
        initialPushChats={true}
        initialPushReplies={true}
        initialPushTrends={false}
        initialBlockedUsers={[]}
        disabled={true}
      />
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect("/login?next=/profile");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/profile");
  }

  const [{ data: profile }, { data: blocks }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("user_blocks")
      .select("blocked_id, block_level")
      .eq("blocker_id", user.id),
  ]);

  let blockedUsers: BlockedUserEntry[] = [];
  if (blocks && blocks.length > 0) {
    const ids = blocks.map((b) => b.blocked_id);
    const { data: blockedProfiles } = await supabase
      .from("profiles")
      .select("id, username, display_name")
      .in("id", ids);

    const profileMap = new Map((blockedProfiles ?? []).map((p) => [p.id, p]));
    blockedUsers = blocks
      .map((b) => {
        const p = profileMap.get(b.blocked_id);
        if (!p) return null;
        return {
          userId: b.blocked_id,
          username: p.username,
          displayName: p.display_name,
          blockLevel: b.block_level,
        };
      })
      .filter((x): x is BlockedUserEntry => x !== null);
  }

  const fallbackUsername =
    profile?.username ?? `user_${user.id.replace(/-/g, "").slice(0, 8)}`;
  const fallbackDisplayName = profile?.display_name ?? fallbackUsername;

  return (
    <SettingsForm
      username={fallbackUsername}
      email={user.email ?? ""}
      initialDisplayName={fallbackDisplayName}
      initialShowNameDefault={profile?.show_name_default ?? true}
      initialAdsEnabled={profile?.ads_enabled ?? false}
      initialDmPrivacy={profile?.dm_privacy ?? "everyone"}
      initialPushEnabled={profile?.push_enabled ?? false}
      initialPushChats={profile?.push_chats ?? true}
      initialPushReplies={profile?.push_replies ?? true}
      initialPushTrends={profile?.push_trends ?? false}
      initialBlockedUsers={blockedUsers}
    />
  );
}
