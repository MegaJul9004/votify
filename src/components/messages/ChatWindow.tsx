"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  Check,
  CornerUpLeft,
  Lock,
  MoreVertical,
  Pencil,
  Send,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { Json } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import {
  decryptMessageFromPeer,
  encryptMessageForPeer,
  ensureE2EEKeys,
  type E2EEKeyPairJwk,
} from "@/lib/e2ee";
import { formatRelativeTime } from "@/lib/poll-utils";
import { getInitials } from "@/components/app-shell/nav-items";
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

export interface DirectMessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  reply_to_id: string | null;
  is_encrypted: boolean;
  iv: string | null;
  edited_at: string | null;
  deleted_at: string | null;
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
    e2ee_public_key: Json | null;
  };
  initialMessages: DirectMessageRow[];
  initialBlockLevel: "full" | "dm_only" | null;
}

function MessageBubble({
  message,
  mine,
  displayText,
  quoted,
  confirmingDelete,
  deleting,
  onReply,
  onEdit,
  onAskDelete,
  onConfirmDelete,
  onCancelDelete,
}: {
  message: DirectMessageRow;
  mine: boolean;
  displayText: string;
  quoted: { authorName: string; body: string } | null;
  confirmingDelete: boolean;
  deleting: boolean;
  onReply: () => void;
  onEdit: () => void;
  onAskDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}) {
  const isDeleted = Boolean(message.deleted_at);
  const swipeHandlers = useSwipeToReply(() => {
    if (!isDeleted) onReply();
  });

  return (
    <div
      id={`dm-${message.id}`}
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
        {!isDeleted && message.reply_to_id && quoted && (
          <QuotedMessageBubble
            authorName={quoted.authorName}
            body={quoted.body}
            inverted={mine}
            onClick={() => scrollToQuotedElement(`dm-${message.reply_to_id}`)}
          />
        )}
        {isDeleted ? (
          <span className="inline-flex items-center gap-1.5 text-xs">
            <Ban className="h-3.5 w-3.5 shrink-0 opacity-75" />
            <span>Diese Nachricht wurde gelöscht</span>
          </span>
        ) : (
          <span>{displayText}</span>
        )}
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-2 px-1">
        <span className="text-[10px] text-zinc-400">
          {formatRelativeTime(message.created_at)}
        </span>
        {!isDeleted && message.edited_at && (
          <span className="text-[10px] italic text-zinc-400">Bearbeitet</span>
        )}
        {!isDeleted && message.is_encrypted && (
          <Lock className="h-2.5 w-2.5 text-emerald-500" aria-label="E2EE" />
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

export function ChatWindow({
  currentUserId,
  otherUser,
  initialMessages,
  initialBlockLevel,
}: ChatWindowProps) {
  const [messages, setMessages] = useState<DirectMessageRow[]>(initialMessages);
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const [keyPair, setKeyPair] = useState<E2EEKeyPairJwk | null>(null);

  const [body, setBody] = useState("");
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [editingTarget, setEditingTarget] = useState<EditTarget | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [blockLevel, setBlockLevel] = useState<"full" | "dm_only" | null>(
    initialBlockLevel,
  );
  const [menuOpen, setMenuOpen] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const prevCountRef = useRef(initialMessages.length);

  const otherLabel = otherUser.display_name?.trim() || `@${otherUser.username}`;
  const peerPubJwk = useMemo(
    () =>
      otherUser.e2ee_public_key && typeof otherUser.e2ee_public_key === "object"
        ? (otherUser.e2ee_public_key as unknown as JsonWebKey)
        : null,
    [otherUser.e2ee_public_key],
  );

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
    const supabase = createClient();
    if (!supabase) return;
    void ensureE2EEKeys(supabase, currentUserId).then((pair) => {
      if (pair) setKeyPair(pair);
    });
  }, [currentUserId]);

  useEffect(() => {
    if (!keyPair || !peerPubJwk) return;
    let cancelled = false;

    async function decryptAll() {
      if (!keyPair || !peerPubJwk) return;
      const entries: [string, string][] = [];
      for (const m of messages) {
        if (!m.deleted_at && m.is_encrypted && m.iv && !decryptedMap[m.id]) {
          const text = await decryptMessageFromPeer(
            keyPair.privateJwk,
            peerPubJwk,
            m.body,
            m.iv,
          );
          entries.push([m.id, text]);
        }
      }
      if (!cancelled && entries.length > 0) {
        setDecryptedMap((prev) => ({
          ...prev,
          ...Object.fromEntries(entries),
        }));
      }
    }

    void decryptAll();
    return () => {
      cancelled = true;
    };
  }, [messages, keyPair, peerPubJwk, decryptedMap]);

  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevCountRef.current = messages.length;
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
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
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

          setDecryptedMap((prev) => {
            if (!(row.id in prev)) return prev;
            const next = { ...prev };
            delete next[row.id];
            return next;
          });

          setMessages((prev) =>
            prev.map((m) => (m.id === row.id ? row : m)),
          );
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUserId, otherUser.id, markAsRead]);

  function getMessageText(m: DirectMessageRow): string {
    if (m.deleted_at) return "🚫 Diese Nachricht wurde gelöscht";
    if (!m.is_encrypted) return m.body;
    return decryptedMap[m.id] ?? "🔐 Wird entschlüsselt...";
  }

  function startEditing(m: DirectMessageRow) {
    if (m.deleted_at) return;
    const text = getMessageText(m);
    setReplyTarget(null);
    setConfirmDeleteId(null);
    setEditingTarget({ id: m.id, originalBody: text });
    setBody(text);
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
    if (!supabase) {
      setError("Supabase ist nicht konfiguriert.");
      return;
    }

    setSending(true);
    setError(null);

    let payloadBody = trimmed;
    let isEncrypted = false;
    let iv: string | null = null;

    if (keyPair && peerPubJwk) {
      try {
        const enc = await encryptMessageForPeer(
          keyPair.privateJwk,
          peerPubJwk,
          trimmed,
        );
        payloadBody = enc.ciphertext;
        iv = enc.iv;
        isEncrypted = true;
      } catch {
        isEncrypted = false;
      }
    }

    if (editingTarget) {
      const targetId = editingTarget.id;
      const { data, error: updateError } = await supabase
        .from("direct_messages")
        .update({
          body: payloadBody,
          is_encrypted: isEncrypted,
          iv,
          edited_at: new Date().toISOString(),
        })
        .eq("id", targetId)
        .eq("sender_id", currentUserId)
        .select()
        .single();

      setSending(false);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      if (data) {
        if (isEncrypted) {
          setDecryptedMap((prev) => ({ ...prev, [data.id]: trimmed }));
        }
        setMessages((prev) => prev.map((m) => (m.id === data.id ? data : m)));
      }
      setEditingTarget(null);
      setBody("");
      return;
    }

    const { data, error: insertError } = await supabase
      .from("direct_messages")
      .insert({
        sender_id: currentUserId,
        recipient_id: otherUser.id,
        body: payloadBody,
        reply_to_id: replyTarget?.id ?? null,
        is_encrypted: isEncrypted,
        iv,
      })
      .select()
      .single();

    setSending(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setBody("");
    setReplyTarget(null);
    if (data) {
      if (isEncrypted) {
        setDecryptedMap((prev) => ({ ...prev, [data.id]: trimmed }));
      }
      setMessages((prev) =>
        prev.some((m) => m.id === data.id) ? prev : [...prev, data],
      );
    }

    void fetch("/api/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipientIds: [otherUser.id],
        category: "chats",
        title: "Neue Direktnachricht",
        body: isEncrypted ? "🔒 Neue verschlüsselte Nachricht" : trimmed.slice(0, 100),
        url: `/messages/${currentUserId}`,
      }),
    }).catch(() => {});
  }

  async function handleConfirmDelete(messageId: string) {
    const supabase = createClient();
    if (!supabase) return;

    setDeletingId(messageId);
    setError(null);

    const { data, error: delError } = await supabase
      .from("direct_messages")
      .update({
        deleted_at: new Date().toISOString(),
        body: "[deleted]",
        is_encrypted: false,
        iv: null,
      })
      .eq("id", messageId)
      .eq("sender_id", currentUserId)
      .select()
      .single();

    setDeletingId(null);
    setConfirmDeleteId(null);

    if (delError) {
      setError(delError.message);
      return;
    }

    if (data) {
      setMessages((prev) => prev.map((m) => (m.id === data.id ? data : m)));
    }
    if (editingTarget?.id === messageId) {
      cancelEditing();
    }
    if (replyTarget?.id === messageId) {
      setReplyTarget(null);
    }
  }

  async function handleSetBlock(level: "full" | "dm_only" | null) {
    const supabase = createClient();
    if (!supabase) return;
    setMenuOpen(false);
    setError(null);

    if (level === null) {
      await supabase
        .from("user_blocks")
        .delete()
        .eq("blocker_id", currentUserId)
        .eq("blocked_id", otherUser.id);
      setBlockLevel(null);
      return;
    }

    const { error: blockErr } = await supabase.from("user_blocks").upsert(
      {
        blocker_id: currentUserId,
        blocked_id: otherUser.id,
        block_level: level,
      },
      { onConflict: "blocker_id,blocked_id" },
    );

    if (blockErr) {
      setError(blockErr.message);
      return;
    }
    setBlockLevel(level);
  }

  return (
    <Card className="flex h-[calc(100vh-11rem)] min-h-[440px] flex-col overflow-hidden md:h-[calc(100vh-5rem)]">
      {/* Header */}
      <div className="relative flex items-center justify-between gap-3 border-b border-zinc-200/80 px-4 py-3.5 dark:border-zinc-800">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/messages"
            aria-label="Zurück zur Übersicht"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-xs font-semibold text-white">
            {getInitials(otherLabel)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {otherLabel}
              </p>
              {peerPubJwk && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Lock className="h-2.5 w-2.5" />
                  <span className="hidden sm:inline">E2EE</span>
                </span>
              )}
            </div>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              @{otherUser.username}
            </p>
          </div>
        </div>

        {/* Two-level Block Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Nutzer-Optionen & Blockieren"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 z-30 mt-1 w-64 rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => void handleSetBlock("dm_only")}
                className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Privatnachrichten blockieren
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Nur DMs sperren · Öffentliche Kommentare bleiben sichtbar
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void handleSetBlock("full")}
                className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                <ShieldBan className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <p className="font-semibold text-rose-700 dark:text-rose-400">
                    Komplett blockieren
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Vollständige Sperre überall (DMs, Gruppen & Kommentare)
                  </p>
                </div>
              </button>

              {blockLevel && (
                <button
                  type="button"
                  onClick={() => void handleSetBlock(null)}
                  className="mt-1 flex w-full items-center gap-2 rounded-xl border-t border-zinc-100 px-3 py-2 text-left text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-zinc-800 dark:text-emerald-400 dark:hover:bg-emerald-950/30 cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Blockierung aufheben</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {blockLevel && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200">
          {blockLevel === "full"
            ? "Du hast diesen Nutzer komplett blockiert (Vollständige Sperre)."
            : "Du hast Privatnachrichten für diesen Nutzer blockiert (Nur DMs gesperrt)."}
        </div>
      )}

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
            const displayText = getMessageText(m);
            const parentMsg = m.reply_to_id
              ? messages.find((p) => p.id === m.reply_to_id)
              : null;

            return (
              <MessageBubble
                key={m.id}
                message={m}
                mine={mine}
                displayText={displayText}
                confirmingDelete={confirmDeleteId === m.id}
                deleting={deletingId === m.id}
                quoted={
                  parentMsg
                    ? {
                        authorName:
                          parentMsg.sender_id === currentUserId
                            ? "Du"
                            : otherLabel,
                        body: getMessageText(parentMsg),
                      }
                    : null
                }
                onReply={() => {
                  setEditingTarget(null);
                  setConfirmDeleteId(null);
                  setReplyTarget({
                    id: m.id,
                    authorName: mine ? "Du" : otherLabel,
                    body: displayText,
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
                : "Nachricht schreiben... (Enter zum Senden)"
            }
            disabled={sending || Boolean(blockLevel)}
            className="max-h-32 min-h-[40px] flex-1 resize-none rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:bg-zinc-900"
          />
          <Button
            type="submit"
            size="md"
            disabled={
              sending || body.trim().length === 0 || Boolean(blockLevel)
            }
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
