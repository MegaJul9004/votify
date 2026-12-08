import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  SocialHub,
  type FriendshipItem,
} from "@/components/social/SocialHub";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Soziales & Freunde",
};

export default async function SocialPage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string }>;
}) {
  const params = await searchParams;
  const addCode = params.add?.trim() ?? "";

  if (!isSupabaseConfigured()) {
    return (
      <Card>
        <CardContent className="space-y-2 p-6">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Soziales & Freunde
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Bitte konfiguriere Supabase in{" "}
            <code className="font-mono">.env.local</code>, um Freundescodes und
            das Freundesystem zu nutzen.
          </p>
        </CardContent>
      </Card>
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect("/login?next=/social");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const nextUrl = addCode ? `/social?add=${encodeURIComponent(addCode)}` : "/social";
    redirect(`/login?next=${encodeURIComponent(nextUrl)}`);
  }

  const [{ data: myProfile }, { data: rows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("friend_code")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("friendships")
      .select("*")
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
      .neq("status", "declined"),
  ]);

  const initialFriendships: FriendshipItem[] = [];
  if (rows && rows.length > 0) {
    const otherIds = rows.map((r) =>
      r.requester_id === user.id ? r.addressee_id : r.requester_id,
    );
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, display_name, friend_code")
      .in("id", otherIds);

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
    for (const r of rows) {
      const otherId = r.requester_id === user.id ? r.addressee_id : r.requester_id;
      const otherUser = profileMap.get(otherId);
      if (otherUser) {
        initialFriendships.push({
          id: r.id,
          requester_id: r.requester_id,
          addressee_id: r.addressee_id,
          status: r.status,
          otherUser,
        });
      }
    }
  }

  const myCode =
    myProfile?.friend_code ??
    `VTF-${user.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;

  return (
    <SocialHub
      currentUserId={user.id}
      myFriendCode={myCode}
      initialFriendships={initialFriendships}
      initialAddCode={addCode}
    />
  );
}
