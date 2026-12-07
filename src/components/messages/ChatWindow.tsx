"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatRelativeTime } from "@/lib/poll-utils";
import { getInitials } from "@/components/app-shell/nav-items";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

export interface DirectMessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

interface ChatWindowProps {
  currentUserId: string;
  otherUser: {
    id: string;
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  };
  initialMessages: DirectMessageRow[];
}

export function ChatWindow({
  currentUserId,
  otherUser,
  initialMessages,
}: ChatWindowProps) {
  const [messages, setMessages] = useState<DirectMessageRow[]>(initialMessages);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const otherLabel = otherUser.display_name?.trim() || `@${otherUser.username}`;

  const markAsRead = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;

    await supabase
      .from("direct_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_id", currentUserId)
      .eq("sender_id", otherUser.id)
      .is("read_at", null);
  }, [currentUserId, otherUser.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    void markAsRead();

    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`dm-${[currentUserId, otherUser.id].sort().join("-")}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
        },
        (payload) => {
          const row = payload.new as DirectMessageRow;
          const belongsToChat =
            (row.sender_id === currentUserId &&
              row.recipient_id === otherUser.id) ||
            (row.sender_id === otherUser.id &&
              row.recipient_id === currentUserId);

          if (!belongsToChat) return;

          setMessages((prev) =>
            prev.some((m) => m.id === row.id) ? prev : [...prev, row],
          );

          if (row.sender_id === otherUser.id) {
            void markAsRead();
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUserId, otherUser.id, markAsRead]);

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    if (sending) return;

    const trimmed = body.trim();
    if (trimmed.length < 1 || trimmed.length > 2000) {
      setError("Nachricht muss zwischen 1 und 2000 Zeichen lang sein.");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase ist nicht konfiguriert.");
      return;
    }

    setSending(true);
    setError(null);

    const { data, error: insertError } = await supabase
      .from("direct_messages")
      .insert({
        sender_id: currentUserId,
        recipient_id: otherUser.id,
        body: trimmed,
      })
      .select()
      .single();

    setSending(false);

    if (insertError) {
      setError(`Nachricht konnte nicht gesendet werden: ${insertError.message}`);
      return;
    }

    setBody("");
    if (data) {
      setMessages((prev) =>
        prev.some((m) => m.id === data.id) ? prev : [...prev, data],
      );
    }
  }

  return (
    <Card className="flex h-[calc(100vh-11rem)] min-h-[420px] flex-col overflow-hidden md:h-[calc(100vh-5rem)]">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-zinc-200/80 px-4 py-3.5 dark:border-zinc-800">
        <Link
          href="/messages"
          aria-label="Zurück zur Übersicht"
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-xs font-semibold text-white">
          {getInitials(otherLabel)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {otherLabel}
          </p>
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
            @{otherUser.username}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center">
            <p className="max-w-xs text-sm text-zinc-500 dark:text-zinc-400">
              Schreibe die erste Nachricht an {otherLabel}.
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === currentUserId;
            return (
              <div
                key={m.id}
                className={cn(
                  "flex flex-col",
                  mine ? "items-end" : "items-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words",
                    mine
                      ? "rounded-br-md bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
                      : "rounded-bl-md bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100",
                  )}
                >
                  {m.body}
                </div>
                <span className="mt-1 px-1 text-[10px] text-zinc-400">
                  {formatRelativeTime(m.created_at)}
                </span>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p
          role="alert"
          className="border-t border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-600 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-400"
        >
          {error}
        </p>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="flex items-end gap-2 border-t border-zinc-200/80 p-3 dark:border-zinc-800"
      >
        <textarea
          rows={1}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder="Nachricht schreiben... (Enter zum Senden)"
          disabled={sending}
          className="max-h-32 min-h-[40px] flex-1 resize-none rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:bg-zinc-900"
        />
        <Button
          type="submit"
          size="md"
          disabled={sending || body.trim().length === 0}
          aria-label="Nachricht senden"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </Card>
  );
}
