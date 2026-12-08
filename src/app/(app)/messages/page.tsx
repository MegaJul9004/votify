import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  MessagesHub,
  type ConversationItem,
  type GroupChatItem,
} from "@/components/messages/MessagesHub";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Nachrichten",
};

export default async function MessagesPage() {
  if (!isSupabaseConfigured()) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Nachrichten
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Bitte konfiguriere Supabase in{" "}
            <code className="font-mono">.env.local</code>, um private 1:1-Chats
            und Gruppenchats zu nutzen.
          </p>
        </CardContent>
      </Card>
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect("/login?next=/messages");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/messages");
  }

  const [{ data: convData }, { data: groupData }] = await Promise.all([
    supabase.rpc("get_my_conversations"),
    supabase.rpc("get_my_group_chats"),
  ]);

  const conversations: ConversationItem[] = (convData ?? []).map((c) => ({
    ...c,
    last_body: c.last_body.startsWith("e2ee:") || c.last_body.length > 80 && !c.last_body.includes(" ")
      ? "🔒 Verschlüsselte Nachricht"
      : c.last_body,
    unread_count: Number(c.unread_count ?? 0),
  }));

  const groups: GroupChatItem[] = (groupData ?? []).map((g) => ({
    ...g,
    member_count: Number(g.member_count ?? 0),
  }));

  return (
    <MessagesHub
      currentUserId={user.id}
      conversations={conversations}
      groups={groups}
    />
  );
}
