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

  if (configured) {
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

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
      <Sidebar user={userSummary} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar user={userSummary} />

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:py-8">
          {!configured && <SupabaseBanner />}
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
