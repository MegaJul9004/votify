import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isValidUuid } from "@/lib/poll-utils";
import { ChatWindow } from "@/components/messages/ChatWindow";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Direktnachricht",
};

export default async function DirectMessageChatPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;

  if (!isValidUuid(userId)) {
    notFound();
  }

  if (!isSupabaseConfigured()) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Direktnachricht
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Supabase ist noch nicht konfiguriert.
          </p>
          <Link
            href="/messages"
            className="inline-block text-sm font-medium text-violet-600 hover:underline dark:text-violet-400"
          >
            Zurück zu Nachrichten
          </Link>
        </CardContent>
      </Card>
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect(`/login?next=/messages/${userId}`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/messages/${userId}`);
  }

  if (userId === user.id) {
    redirect("/messages");
  }

  const [{ data: otherProfile }, { data: messages }, { data: blockRow }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url, e2ee_public_key")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("direct_messages")
        .select(
          "id, sender_id, recipient_id, body, reply_to_id, is_encrypted, iv, edited_at, deleted_at, created_at, read_at",
        )
        .or(
          `and(sender_id.eq.${user.id},recipient_id.eq.${userId}),and(sender_id.eq.${userId},recipient_id.eq.${user.id})`,
        )
        .order("created_at", { ascending: true })
        .limit(200),
      supabase
        .from("user_blocks")
        .select("block_level")
        .eq("blocker_id", user.id)
        .eq("blocked_id", userId)
        .maybeSingle(),
    ]);

  if (!otherProfile) {
    notFound();
  }

  return (
    <ChatWindow
      currentUserId={user.id}
      otherUser={otherProfile}
      initialMessages={messages ?? []}
      initialBlockLevel={blockRow?.block_level ?? null}
    />
  );
}
