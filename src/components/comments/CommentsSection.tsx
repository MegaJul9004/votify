"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Ban,
  Check,
  CornerUpLeft,
  Lock,
  MessageCircle,
  MessagesSquare,
  Pencil,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import type { PollOption } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { formatRelativeTime, getOptionColor } from "@/lib/poll-utils";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

interface CommentRow {
  id: string;
  body: string;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  author_id: string;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
  author_option_id: string | null;
  reply_to_id: string | null;
  reply_body: string | null;
  reply_author_name: string | null;
}

interface CommentsSectionProps {
  pollId: string;
  options: PollOption[];
  currentUser: { id: string } | null;
  myVoteOptionId: string | null;
}

type TabKey = "public" | "faction" | "dm";

function CommentItem({
  comment,
  currentUser,
  votedMeta,
  confirmingDelete,
  deleting,
  onReply,
  onStartEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  comment: CommentRow;
  currentUser: { id: string } | null;
  votedMeta: { label: string; color: string } | null;
  confirmingDelete: boolean;
  deleting: boolean;
  onReply: (target: ReplyTarget) => void;
  onStartEdit: (target: EditTarget) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (id: string) => void;
}) {
  const displayName =
    comment.author_display_name?.trim() || `@${comment.author_username}`;
  const isSelf = currentUser?.id === comment.author_id;
  const isDeleted = Boolean(comment.deleted_at);

  const swipeHandlers = useSwipeToReply(() => {
    if (!currentUser || isDeleted) return;
    onReply({
      id: comment.id,
      authorName: displayName,
      body: comment.body,
    });
  });

  return (
    <li
      id={`comment-${comment.id}`}
      {...swipeHandlers}
      className="flex items-start gap-3 rounded-2xl border border-zinc-200/70 bg-zinc-50/50 p-3.5 transition-shadow dark:border-zinc-800/80 dark:bg-zinc-950/40"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-[11px] font-semibold text-white">
        {getInitials(displayName)}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {isSelf || !currentUser ? (
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {displayName}
                {isSelf && (
                  <span className="ml-1 text-[11px] font-normal text-zinc-400">
                    (Du)
                  </span>
                )}
              </span>
            ) : (
              <Link
                href={`/messages/${comment.author_id}`}
                title="Private Nachricht senden"
                className="text-xs font-semibold text-zinc-900 hover:text-violet-600 hover:underline dark:text-zinc-100 dark:hover:text-violet-400"
              >
                {displayName}
              </Link>
            )}

            {votedMeta && (
              <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: votedMeta.color }}
                />
                <span className="max-w-[140px] truncate">{votedMeta.label}</span>
              </span>
            )}

            <span className="text-[11px] text-zinc-400">
              {formatRelativeTime(comment.created_at)}
            </span>

            {!isDeleted && comment.edited_at && (
              <span className="text-[11px] italic text-zinc-400">
                Bearbeitet
              </span>
            )}
          </div>

          {currentUser && !isDeleted && (
            <div className="flex flex-wrap items-center gap-1">
              {confirmingDelete ? (
                <div className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-2 py-1 text-[11px] dark:bg-rose-950/50">
                  <span className="font-medium text-rose-700 dark:text-rose-300">
                    Für alle löschen?
                  </span>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => onConfirmDelete(comment.id)}
                    className="rounded-lg bg-rose-600 px-2 py-0.5 font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                  >
                    {deleting ? "..." : "Ja"}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={onCancelDelete}
                    className="rounded-lg px-1.5 py-0.5 font-medium text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    Abbrechen
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onReply({
                        id: comment.id,
                        authorName: displayName,
                        body: comment.body,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <CornerUpLeft className="h-3 w-3" />
                    <span>Antworten</span>
                  </button>

                  {isSelf && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onStartEdit({
                            id: comment.id,
                            originalBody: comment.body,
                          })
                        }
                        aria-label="Kommentar bearbeiten"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-500 transition hover:bg-amber-100/80 hover:text-amber-800 dark:text-zinc-400 dark:hover:bg-amber-950/50 dark:hover:text-amber-300 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span className="hidden sm:inline">Bearbeiten</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRequestDelete(comment.id)}
                        aria-label="Kommentar löschen"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-500 transition hover:bg-rose-100/80 hover:text-rose-700 dark:text-zinc-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span className="hidden sm:inline">Löschen</span>
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {isDeleted ? (
          <p className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-200/60 px-2.5 py-1 text-xs italic text-zinc-500 dark:bg-zinc-800/70 dark:text-zinc-400">
            <Ban className="h-3.5 w-3.5 shrink-0" />
            <span>Dieser Kommentar wurde gelöscht</span>
          </p>
        ) : (
          <>
            {comment.reply_to_id && comment.reply_body && (
              <QuotedMessageBubble
                authorName={comment.reply_author_name ?? "Nachricht"}
                body={comment.reply_body}
                onClick={() =>
                  scrollToQuotedElement(`comment-${comment.reply_to_id}`)
                }
              />
            )}

            <p className="whitespace-pre-wrap break-words text-sm text-zinc-800 dark:text-zinc-200">
              {comment.body}
            </p>
          </>
        )}
      </div>
    </li>
  );
}

export function CommentsSection({
  pollId,
  options,
  currentUser,
  myVoteOptionId,
}: CommentsSectionProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("public");
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState("");
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const optionLookup = useMemo(() => {
    const map = new Map<string, { label: string; color: string }>();
    const sorted = [...options].sort((a, b) => a.position - b.position);
    sorted.forEach((opt, idx) => {
      map.set(opt.id, { label: opt.label, color: getOptionColor(idx) });
    });
    return map;
  }, [options]);

  const myOption = myVoteOptionId ? optionLookup.get(myVoteOptionId) : null;
  const factionUnlocked = Boolean(currentUser && myVoteOptionId);

  const fetchComments = useCallback(
    async (scope: "public" | "faction") => {
      if (scope === "faction" && !factionUnlocked) {
        setComments([]);
        return;
      }
      const supabase = createClient();
      if (!supabase) return;

      setLoading(true);
      const { data, error: rpcError } = await supabase.rpc(
        "get_poll_comments",
        {
          p_poll_id: pollId,
          p_scope: scope,
        },
      );
      setLoading(false);

      if (rpcError) {
        setError(`Kommentare konnten nicht geladen werden: ${rpcError.message}`);
        return;
      }
      setComments((data ?? []) as CommentRow[]);
    },
    [pollId, factionUnlocked],
  );

  useEffect(() => {
    if (activeTab === "dm") return;
    setError(null);
    setReplyTarget(null);
    setEditTarget(null);
    setDeleteConfirmId(null);
    void fetchComments(activeTab);

    if (activeTab === "faction" && !factionUnlocked) return;
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`comments-${pollId}-${activeTab}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "comments",
          filter: `poll_id=eq.${pollId}`,
        },
        () => {
          void fetchComments(activeTab);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeTab, fetchComments, factionUnlocked, pollId]);

  function startEdit(target: EditTarget) {
    setReplyTarget(null);
    setDeleteConfirmId(null);
    setEditTarget(target);
    setBody(target.originalBody);
  }

  function cancelEdit() {
    setEditTarget(null);
    setBody("");
  }

  function startReply(target: ReplyTarget) {
    setEditTarget(null);
    setDeleteConfirmId(null);
    setReplyTarget(target);
  }

  async function handleConfirmDelete(commentId: string) {
    if (!currentUser || activeTab === "dm" || deletingId) return;
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase ist nicht konfiguriert.");
      return;
    }

    setDeletingId(commentId);
    setError(null);

    const { error: deleteError } = await supabase
      .from("comments")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", commentId)
      .eq("author_id", currentUser.id);

    setDeletingId(null);
    setDeleteConfirmId(null);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    if (editTarget?.id === commentId) {
      cancelEdit();
    }
    if (replyTarget?.id === commentId) {
      setReplyTarget(null);
    }
    await fetchComments(activeTab);
  }

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (activeTab === "dm" || !currentUser || submitting) return;
    if (activeTab === "faction" && !factionUnlocked) return;

    const trimmed = body.trim();
    if (trimmed.length < 1 || trimmed.length > 2000) {
      setError("Kommentar muss zwischen 1 und 2000 Zeichen lang sein.");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase ist nicht konfiguriert.");
      return;
    }

    setSubmitting(true);
    setError(null);

    if (editTarget) {
      const { error: updateError } = await supabase
        .from("comments")
        .update({ body: trimmed })
        .eq("id", editTarget.id)
        .eq("author_id", currentUser.id);

      setSubmitting(false);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      cancelEdit();
      await fetchComments(activeTab);
      return;
    }

    const parentComment = replyTarget
      ? comments.find((c) => c.id === replyTarget.id)
      : null;

    const { error: insertError } = await supabase.from("comments").insert({
      poll_id: pollId,
      author_id: currentUser.id,
      scope: activeTab,
      body: trimmed,
      reply_to_id: replyTarget?.id ?? null,
    });

    setSubmitting(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    if (parentComment && parentComment.author_id !== currentUser.id) {
      void fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientIds: [parentComment.author_id],
          category: "replies",
          title: "Neue Antwort auf deinen Kommentar",
          body: trimmed.slice(0, 120),
          url: `/poll/${pollId}`,
        }),
      }).catch(() => {});
    }

    setBody("");
    setReplyTarget(null);
    await fetchComments(activeTab);
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <MessagesSquare className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
          <CardTitle>Diskussion & Nachrichten</CardTitle>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Kommunikationsbereiche"
          className="grid grid-cols-3 gap-1.5 rounded-2xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-950"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "public"}
            onClick={() => setActiveTab("public")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition cursor-pointer sm:text-sm",
              activeTab === "public"
                ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
            )}
          >
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Öffentlich</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "faction"}
            onClick={() => setActiveTab("faction")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition cursor-pointer sm:text-sm",
              activeTab === "faction"
                ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
            )}
          >
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {myOption ? `Team ${myOption.label}` : "Meine Seite"}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "dm"}
            onClick={() => setActiveTab("dm")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition cursor-pointer sm:text-sm",
              activeTab === "dm"
                ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
            )}
          >
            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Direktnachrichten</span>
          </button>
        </div>

        {/* DM info tab */}
        {activeTab === "dm" && (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-5 dark:border-zinc-800 dark:bg-zinc-950/50">
            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              Klicke auf einen Namen in den Kommentaren oder der Voter-Liste,
              um eine private Nachricht zu starten.
            </p>
            <Link
              href="/messages"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-medium text-white shadow-xs transition hover:from-violet-500 hover:to-fuchsia-500"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Zu meinen Nachrichten</span>
            </Link>
          </div>
        )}

        {/* Faction locked */}
        {activeTab === "faction" && !factionUnlocked && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 px-5 py-8 text-center dark:border-zinc-800 dark:bg-zinc-950/50">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 text-violet-600 dark:bg-violet-950/70 dark:text-violet-400">
              <Lock className="h-5 w-5" />
            </div>
            <p className="max-w-md text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Nur wer abgestimmt hat, kann den Fraktions-Chat seiner Seite sehen.
            </p>
            {!currentUser && (
              <Link
                href={`/login?next=/poll/${pollId}`}
                className="text-xs font-semibold text-violet-600 hover:underline dark:text-violet-400"
              >
                Jetzt anmelden und abstimmen
              </Link>
            )}
          </div>
        )}

        {/* Comment Thread (public or unlocked faction) */}
        {(activeTab === "public" ||
          (activeTab === "faction" && factionUnlocked)) && (
          <div className="flex flex-col gap-4">
            {activeTab === "faction" && myOption && (
              <div className="flex items-center gap-2 rounded-xl border border-violet-200/80 bg-violet-50/70 px-3.5 py-2 text-xs font-medium text-violet-800 dark:border-violet-800/50 dark:bg-violet-950/40 dark:text-violet-300">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: myOption.color }}
                />
                <span>
                  Geschützter Fraktions-Chat exklusiv für{" "}
                  <strong>Team {myOption.label}</strong>
                </span>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
              >
                {error}
              </p>
            )}

            {currentUser ? (
              <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                {editTarget ? (
                  <EditComposerBar
                    editTarget={editTarget}
                    onCancel={cancelEdit}
                    label="Kommentar bearbeiten"
                  />
                ) : (
                  replyTarget && (
                    <ReplyComposerBar
                      replyTarget={replyTarget}
                      onCancel={() => setReplyTarget(null)}
                    />
                  )
                )}
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && editTarget) {
                      e.preventDefault();
                      cancelEdit();
                      return;
                    }
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      void handleSubmit();
                    }
                  }}
                  placeholder={
                    editTarget
                      ? "Kommentar bearbeiten... (Strg+Enter zum Speichern, Esc zum Abbrechen)"
                      : activeTab === "faction"
                        ? `Nachricht an Team ${myOption?.label ?? ""}... (Strg+Enter zum Senden)`
                        : "Öffentlichen Kommentar schreiben... (Strg+Enter zum Senden)"
                  }
                  disabled={submitting}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">
                    {body.trim().length}/2000 ·{" "}
                    {editTarget
                      ? "Esc zum Abbrechen"
                      : "Tipp: Nach rechts wischen zum Zitieren"}
                  </span>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={submitting || body.trim().length === 0}
                  >
                    {editTarget ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>{submitting ? "Speichert..." : "Speichern"}</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" />
                        <span>{submitting ? "Sendet..." : "Senden"}</span>
                      </>
                    )}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                <span className="text-zinc-600 dark:text-zinc-400">
                  Melde dich an, um mitzudiskutieren.
                </span>
                <Link
                  href={`/login?next=/poll/${pollId}`}
                  className="font-semibold text-violet-600 hover:underline dark:text-violet-400"
                >
                  Anmelden
                </Link>
              </div>
            )}

            {/* List */}
            {loading && comments.length === 0 ? (
              <div className="space-y-2.5">
                <div className="h-16 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800/60" />
                <div className="h-16 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800/60" />
              </div>
            ) : comments.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                Noch keine Kommentare in diesem Bereich. Mach den Anfang!
              </p>
            ) : (
              <ul className="space-y-3">
                {comments.map((c) => {
                  const votedMeta = c.author_option_id
                    ? optionLookup.get(c.author_option_id) ?? null
                    : null;

                  return (
                    <CommentItem
                      key={c.id}
                      comment={c}
                      currentUser={currentUser}
                      votedMeta={votedMeta}
                      confirmingDelete={deleteConfirmId === c.id}
                      deleting={deletingId === c.id}
                      onReply={startReply}
                      onStartEdit={startEdit}
                      onRequestDelete={(id) => setDeleteConfirmId(id)}
                      onCancelDelete={() => setDeleteConfirmId(null)}
                      onConfirmDelete={(id) => void handleConfirmDelete(id)}
                    />
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
