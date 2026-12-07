import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { SettingsForm } from "@/components/profile/SettingsForm";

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

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  const fallbackUsername =
    profile?.username ?? `user_${user.id.replace(/-/g, "").slice(0, 8)}`;
  const fallbackDisplayName =
    profile?.display_name ?? fallbackUsername;

  return (
    <SettingsForm
      username={fallbackUsername}
      email={user.email ?? ""}
      initialDisplayName={fallbackDisplayName}
      initialShowNameDefault={profile?.show_name_default ?? true}
      initialAdsEnabled={profile?.ads_enabled ?? false}
    />
  );
}
