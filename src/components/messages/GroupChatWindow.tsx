"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  Check,
  CornerUpLeft,
  Pencil,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatRelativeTime } from "@/lib/poll-utils";
import {
  EditComposerBar,
  QuotedMessageBubble,
  ReplyComposerBar,
  scrollToQuotedElement,
  useSwipeToReply,
  type EditTarget,
  type ReplyTarget,
} from "@/components/chat/ReplyPreview";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

export interface GroupMessageItem {
  id: string;
  group_id: string;
  sender_id: string;
  sender_username: string;
  sender_display_name: string | null;
  body: string;
  reply_to_id: string | null;
  reply_body: string | null;
  reply_sender_name: string | null;
  edited_at: string | null;
  deleted_at: string | null;
  created_at: string;
}

interface GroupMember {
  id: string;
  username: string;
  display_name: string | null;
}

interface GroupChatWindowProps {
  groupId: string;
  groupName: string;
  currentUserId: string;
  members: GroupMember[];
  initialMessages: GroupMessageItem[];
}

function GroupBubble({
  msg,
  mine,
  confirmingDelete,
  deleting,
  onReply,
  onEdit,
  onAskDelete,
  onConfirmDelete,
  onCancelDelete,
}: {
  msg: GroupMessageItem;
  mine: boolean;
  confirmingDelete: boolean;
  deleting: boolean;
  onReply: () => void;
  onEdit: () => void;
  onAskDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}) {
  const senderLabel =
    msg.sender_display_name?.trim() || `@${msg.sender_username}`;
  const isDeleted = Boolean(msg.deleted_at);
  const swipeHandlers = useSwipeToReply(() => {
    if (!isDeleted) onReply();
  });

  return (
    <div
      id={`gm-${msg.id}`}
      {...swipeHandlers}
      className={cn(
        "group flex flex-col rounded-2xl transition-shadow",
        mine ? "items-end" : "items-start",
      )}
    >
      <div
        className={cn(
          "max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words",
          isDeleted
            ? "border border-zinc-200/80 bg-zinc-100/80 text-zinc-500 italic dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400"
            : mine
              ? "rounded-br-md bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
              : "rounded-bl-md bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100",
        )}
      >
        {!mine && (
          <p
            className={cn(
              "mb-0.5 text-[11px] font-semibold",
              isDeleted
                ? "text-zinc-500 dark:text-zinc-400"
                : "text-violet-600 dark:text-violet-400",
            )}
          >
            {senderLabel}
          </p>
        )}
        {!isDeleted && msg.reply_to_id && msg.reply_body && (
          <QuotedMessageBubble
            authorName={msg.reply_sender_name ?? "Nachricht"}
            body={msg.reply_body}
            inverted={mine}
            onClick={() => scrollToQuotedElement(`gm-${msg.reply_to_id}`)}
          />
        )}
        {isDeleted ? (
          <span className="inline-flex items-center gap-1.5 text-xs">
            <Ban className="h-3.5 w-3.5 shrink-0 opacity-75" />
            <span>Diese Nachricht wurde gelöscht</span>
          </span>
        ) : (
          <span>{msg.body}</span>
        )}
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-2 px-1">
        <span className="text-[10px] text-zinc-400">
          {formatRelativeTime(msg.created_at)}
        </span>
        {!isDeleted && msg.edited_at && (
          <span className="text-[10px] italic text-zinc-400">Bearbeitet</span>
        )}
        {!isDeleted && (
          <button
            type="button"
            onClick={onReply}
            className="inline-flex items-center gap-0.5 text-[10px] font-medium text-zinc-400 opacity-85 transition hover:text-violet-600 sm:opacity-0 sm:group-hover:opacity-100 dark:hover:text-violet-400 cursor-pointer"
          >
            <CornerUpLeft className="h-2.5 w-2.5" />
            <span>Antworten</span>
          </button>
        )}
        {mine && !isDeleted && (
          <>
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-0.5 text-[10px] font-medium text-zinc-400 opacity-85 transition hover:text-amber-600 sm:opacity-0 sm:group-hover:opacity-100 dark:hover:text-amber-400 cursor-pointer"
            >
              <Pencil className="h-2.5 w-2.5" />
              <span>Bearbeiten</span>
            </button>
            <button
              type="button"
              onClick={onAskDelete}
              className="inline-flex items-center gap-0.5 text-[10px] font-medium text-zinc-400 opacity-85 transition hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100 dark:hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="h-2.5 w-2.5" />
              <span>Löschen</span>
            </button>
          </>
        )}
      </div>

      {confirmingDelete && !isDeleted && (
        <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] dark:border-rose-900/60 dark:bg-rose-950/40">
          <span className="font-medium text-rose-800 dark:text-rose-200">
            Für alle löschen?
          </span>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirmDelete}
            className="rounded-md bg-rose-600 px-2 py-0.5 font-semibold text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
          >
            {deleting ? "..." : "Löschen"}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onCancelDelete}
            className="rounded-md px-2 py-0.5 font-medium text-zinc-600 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
          >
            Abbrechen
          </button>
        </div>
      )}
    </div>
  );
}

export function GroupChatWindow({
  groupId,
  groupName,
  currentUserId,
  members,
  initialMessages,
}: GroupChatWindowProps) {
  const [messages, setMessages] = useState<GroupMessageItem[]>(initialMessages);
  const [body, setBody] = useState("");
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [editingTarget, setEditingTarget] = useState<EditTarget | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const prevCountRef = useRef(initialMessages.length);

  const reloadMessages = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;
    const { data } = await supabase.rpc("get_group_messages", {
      p_group_id: groupId,
    });
    if (data) {
      setMessages(data as GroupMessageItem[]);
    }
  }, [groupId]);

  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`group-${groupId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "group_messages",
          filter: `group_id=eq.${groupId}`,
        },
        () => {
          void reloadMessages();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [groupId, reloadMessages]);

  function startEditing(m: GroupMessageItem) {
    if (m.deleted_at) return;
    setReplyTarget(null);
    setConfirmDeleteId(null);
    setEditingTarget({ id: m.id, originalBody: m.body });
    setBody(m.body);
    setError(null);
    setTimeout(() => textareaRef.current?.focus(), 0);
  }

  function cancelEditing() {
    setEditingTarget(null);
    setBody("");
  }

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (sending) return;

    const trimmed = body.trim();
    if (trimmed.length < 1 || trimmed.length > 2000) {
      setError("Nachricht muss zwischen 1 und 2000 Zeichen lang sein.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setSending(true);
    setError(null);

    if (editingTarget) {
      const { error: updateError } = await supabase
        .from("group_messages")
        .update({
          body: trimmed,
          edited_at: new Date().toISOString(),
        })
        .eq("id", editingTarget.id)
        .eq("sender_id", currentUserId);

      setSending(false);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setEditingTarget(null);
      setBody("");
      await reloadMessages();
      return;
    }

    const { error: insertError } = await supabase.from("group_messages").insert({
      group_id: groupId,
      sender_id: currentUserId,
      body: trimmed,
      reply_to_id: replyTarget?.id ?? null,
    });

    setSending(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setBody("");
    setReplyTarget(null);
    await reloadMessages();

    const otherMemberIds = members
      .map((m) => m.id)
      .filter((id) => id !== currentUserId);
    if (otherMemberIds.length > 0) {
      void fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientIds: otherMemberIds,
          category: "chats",
          title: `Gruppe: ${groupName}`,
          body: trimmed.slice(0, 100),
          url: `/messages/group/${groupId}`,
        }),
      }).catch(() => {});
    }
  }

  async function handleConfirmDelete(messageId: string) {
    const supabase = createClient();
    if (!supabase) return;

    setDeletingId(messageId);
    setError(null);

    const { error: delError } = await supabase
      .from("group_messages")
      .update({
        deleted_at: new Date().toISOString(),
        body: "[deleted]",
      })
      .eq("id", messageId)
      .eq("sender_id", currentUserId);

    setDeletingId(null);
    setConfirmDeleteId(null);

    if (delError) {
      setError(delError.message);
      return;
    }

    if (editingTarget?.id === messageId) {
      cancelEditing();
    }
    if (replyTarget?.id === messageId) {
      setReplyTarget(null);
    }
    await reloadMessages();
  }

  return (
    <Card className="flex h-[calc(100vh-11rem)] min-h-[440px] flex-col overflow-hidden md:h-[calc(100vh-5rem)]">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-zinc-200/80 px-4 py-3.5 dark:border-zinc-800">
        <Link
          href="/messages"
          aria-label="Zurück zur Übersicht"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white">
          <Users className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {groupName}
          </p>
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
            {members.length} Mitglieder:{" "}
            {members
              .slice(0, 4)
              .map((m) => m.display_name?.trim() || `@${m.username}`)
              .join(", ")}
            {members.length > 4 ? ` +${members.length - 4}` : ""}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center">
            <p className="max-w-xs text-sm text-zinc-500 dark:text-zinc-400">
              Starte die Unterhaltung in {groupName}!
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === currentUserId;
            const senderLabel =
              m.sender_display_name?.trim() || `@${m.sender_username}`;

            return (
              <GroupBubble
                key={m.id}
                msg={m}
                mine={mine}
                confirmingDelete={confirmDeleteId === m.id}
                deleting={deletingId === m.id}
                onReply={() => {
                  setEditingTarget(null);
                  setConfirmDeleteId(null);
                  setReplyTarget({
                    id: m.id,
                    authorName: mine ? "Du" : senderLabel,
                    body: m.body,
                  });
                  setTimeout(() => textareaRef.current?.focus(), 0);
                }}
                onEdit={() => startEditing(m)}
                onAskDelete={() =>
                  setConfirmDeleteId((cur) => (cur === m.id ? null : m.id))
                }
                onConfirmDelete={() => void handleConfirmDelete(m.id)}
                onCancelDelete={() => setConfirmDeleteId(null)}
              />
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
      <div className="flex flex-col gap-2 border-t border-zinc-200/80 p-3 dark:border-zinc-800">
        {editingTarget && (
          <EditComposerBar
            editTarget={editingTarget}
            onCancel={cancelEditing}
          />
        )}
        {!editingTarget && replyTarget && (
          <ReplyComposerBar
            replyTarget={replyTarget}
            onCancel={() => setReplyTarget(null)}
          />
        )}
        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={2000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && editingTarget) {
                e.preventDefault();
                cancelEditing();
                return;
              }
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder={
              editingTarget
                ? "Nachricht bearbeiten... (Enter zum Speichern, Esc zum Abbrechen)"
                : "Nachricht an die Gruppe... (Enter zum Senden)"
            }
            disabled={sending}
            className="max-h-32 min-h-[40px] flex-1 resize-none rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:bg-zinc-900"
          />
          <Button
            type="submit"
            size="md"
            disabled={sending || body.trim().length === 0}
            aria-label={editingTarget ? "Änderung speichern" : "Nachricht senden"}
          >
            {editingTarget ? (
              <Check className="h-4 w-4" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </div>
    </Card>
  );
}
