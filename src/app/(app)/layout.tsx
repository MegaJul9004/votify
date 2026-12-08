import { Megaphone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { SupabaseBanner } from "@/components/SupabaseBanner";
import { Sidebar } from "@/components/app-shell/Sidebar";
import { TopBar } from "@/components/app-shell/TopBar";
import { BottomNav } from "@/components/app-shell/BottomNav";
import type { UserSummary } from "@/components/app-shell/nav-items";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const configured = isSupabaseConfigured();
  let userSummary: UserSummary | null = null;
  let showCreditsNav = false;
  let isAdmin = false;
  let announcementText: string | null = null;

  if (configured) {
    const supabase = await createClient();
    if (supabase) {
      const [{ data: authData }, { data: appSettingsData }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.rpc("get_public_app_settings"),
      ]);

      const settingsRow = Array.isArray(appSettingsData)
        ? appSettingsData[0]
        : null;
      if (settingsRow) {
        showCreditsNav = Boolean(settingsRow.show_credits_nav);
        isAdmin = Boolean(settingsRow.is_admin);
        announcementText = settingsRow.announcement_text?.trim() || null;
      }

      const user = authData.user;
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("username, display_name, avatar_url")
          .eq("id", user.id)
          .maybeSingle();

        const fallbackName =
          profile?.display_name ??
          profile?.username ??
          user.email?.split("@")[0] ??
          "Votify User";

        userSummary = {
          id: user.id,
          email: user.email ?? null,
          username: profile?.username ?? "user",
          displayName: fallbackName,
          avatarUrl: profile?.avatar_url ?? null,
        };
      }
    }
  }

  return (
    <div className="flex min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <Sidebar
        user={userSummary}
        showCredits={showCreditsNav}
        isAdmin={isAdmin}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar user={userSummary} />

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:py-8">
          {!configured && <SupabaseBanner />}
          {announcementText && (
            <div
              role="status"
              className="mb-6 flex items-center gap-3 rounded-2xl border border-violet-200/80 bg-gradient-to-r from-violet-50 to-fuchsia-50 px-4 py-3 text-sm font-medium text-violet-950 dark:border-violet-800/50 dark:from-violet-950/50 dark:to-fuchsia-950/40 dark:text-violet-100"
            >
              <Megaphone className="h-4.5 w-4.5 shrink-0 text-violet-600 dark:text-violet-400" />
              <p className="min-w-0 flex-1 break-words">{announcementText}</p>
            </div>
          )}
          {children}
        </main>
      </div>

      <BottomNav showCredits={showCreditsNav} isAdmin={isAdmin} />
    </div>
  );
}
