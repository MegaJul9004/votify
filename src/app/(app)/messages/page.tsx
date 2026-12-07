import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { formatRelativeTime } from "@/lib/poll-utils";
import { getInitials } from "@/components/app-shell/nav-items";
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
            zu nutzen.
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

  const { data: conversations } = await supabase.rpc("get_my_conversations");
  const list = conversations ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Nachrichten
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Deine privaten 1:1-Unterhaltungen auf Votify.
        </p>
      </div>

      {list.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
              <MessageCircle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Noch keine Direktnachrichten
              </h2>
              <p className="max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                Klicke in einem Voting auf den Namen eines Nutzers (in den
                Kommentaren oder der öffentlichen Voter-Liste), um einen privaten
                Chat zu starten.
              </p>
            </div>
            <Link
              href="/"
              className="mt-1 inline-flex items-center rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-medium text-white shadow-xs transition hover:from-violet-500 hover:to-fuchsia-500"
            >
              Votings entdecken
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
            {list.map((conv) => {
              const name = conv.display_name?.trim() || `@${conv.username}`;
              const isMine = conv.last_sender_id === user.id;
              const unreadCount = Number(conv.unread_count ?? 0);

              return (
                <li key={conv.user_id}>
                  <Link
                    href={`/messages/${conv.user_id}`}
                    className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-zinc-50 sm:px-5 dark:hover:bg-zinc-900"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-xs font-semibold text-white">
                      {getInitials(name)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {name}{" "}
                          <span className="font-normal text-xs text-zinc-400">
                            @{conv.username}
                          </span>
                        </p>
                        <span className="shrink-0 text-[11px] text-zinc-400">
                          {formatRelativeTime(conv.last_at)}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">
                          {isMine ? `Du: ${conv.last_body}` : conv.last_body}
                        </p>
                        {unreadCount > 0 && (
                          <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-violet-600 px-1.5 text-[11px] font-bold text-white">
                            {unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
