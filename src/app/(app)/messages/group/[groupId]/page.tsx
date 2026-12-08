import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isValidUuid } from "@/lib/poll-utils";
import {
  GroupChatWindow,
  type GroupMessageItem,
} from "@/components/messages/GroupChatWindow";
import { Card, CardContent } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Gruppenchat",
};

export default async function GroupChatPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await params;

  if (!isValidUuid(groupId)) {
    notFound();
  }

  if (!isSupabaseConfigured()) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Gruppenchat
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
    redirect(`/login?next=/messages/group/${groupId}`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/messages/group/${groupId}`);
  }

  const [{ data: group }, { data: memberRows }, { data: messagesData }] =
    await Promise.all([
      supabase
        .from("group_chats")
        .select("*")
        .eq("id", groupId)
        .maybeSingle(),
      supabase
        .from("group_chat_members")
        .select("user_id")
        .eq("group_id", groupId),
      supabase.rpc("get_group_messages", { p_group_id: groupId }),
    ]);

  if (!group) {
    notFound();
  }

  const memberIds = (memberRows ?? []).map((m) => m.user_id);
  const { data: profiles } = memberIds.length
    ? await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", memberIds)
    : { data: [] };

  return (
    <GroupChatWindow
      groupId={group.id}
      groupName={group.name}
      currentUserId={user.id}
      members={profiles ?? []}
      initialMessages={(messagesData ?? []) as GroupMessageItem[]}
    />
  );
}
