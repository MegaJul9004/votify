"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  MessageSquarePlus,
  Pencil,
  Search,
  Send,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatNumber, formatRelativeTime } from "@/lib/poll-utils";
import { getOrCreateVoterToken } from "@/lib/voter-identity";
import { getInitials } from "@/components/app-shell/nav-items";
import {
  EditComposerBar,
  type EditTarget,
} from "@/components/chat/ReplyPreview";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { cn } from "@/lib/utils";

interface CustomAnswerItem {
  id: string;
  poll_id: string;
  author_id: string | null;
  author_label: string;
  body: string;
  created_at: string;
  edited_at: string | null;
  like_count: number;
  liked_by_me: boolean;
  is_mine: boolean;
}

type SortMode = "top" | "new" | "old";

interface CustomAnswersSectionProps {
  pollId: string;
  currentUserId: string | null;
}

export function CustomAnswersSection({
  pollId,
  currentUserId,
}: CustomAnswersSectionProps) {
  const [answers, setAnswers] = useState<CustomAnswerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortMode, setSortMode] = useState<SortMode>("top");
  const [searchQuery, setSearchQuery] = useState("");
  const [body, setBody] = useState("");
  const [guestName, setGuestName] = useState("");
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnswers = useCallback(async () => {
    try {
      const voterToken = await getOrCreateVoterToken();
      const res = await fetch(
        `/api/custom-answers?pollId=${encodeURIComponent(pollId)}&voterToken=${encodeURIComponent(voterToken)}`,
      );
      if (!res.ok) return;
      const json = (await res.json()) as { answers?: CustomAnswerItem[] };
      setAnswers(
        (json.answers ?? []).map((a) => ({
          ...a,
          edited_at: a.edited_at ?? null,
          like_count: Number(a.like_count ?? 0),
          liked_by_me: Boolean(a.liked_by_me),
          is_mine: Boolean(a.is_mine),
        })),
      );
    } finally {
      setLoading(false);
    }
  }, [pollId]);

  useEffect(() => {
    void loadAnswers();

    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`custom-answers-${pollId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "poll_custom_answers",
          filter: `poll_id=eq.${pollId}`,
        },
        () => {
          void loadAnswers();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [pollId, loadAnswers]);

  function startEdit(ans: CustomAnswerItem) {
    setDeleteConfirmId(null);
    setEditTarget({ id: ans.id, originalBody: ans.body });
    setBody(ans.body);
  }

  function cancelEdit() {
    setEditTarget(null);
    setBody("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const trimmed = body.trim();
    if (trimmed.length < 1 || trimmed.length > 500) {
      setError("Deine Antwort muss zwischen 1 und 500 Zeichen lang sein.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const voterToken = await getOrCreateVoterToken();

      if (editTarget) {
        const res = await fetch("/api/custom-answers", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            answerId: editTarget.id,
            body: trimmed,
            voterToken,
          }),
        });
        const json = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok) {
          setError(json.error ?? "Antwort konnte nicht aktualisiert werden.");
          setSubmitting(false);
          return;
        }

        cancelEdit();
        setSubmitting(false);
        await loadAnswers();
        return;
      }

      const res = await fetch("/api/custom-answers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pollId,
          body: trimmed,
          authorLabel: guestName.trim() || "Gast",
          voterToken,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(json.error ?? "Antwort konnte nicht gespeichert werden.");
        setSubmitting(false);
        return;
      }

      setBody("");
      setSubmitting(false);
      await loadAnswers();
    } catch {
      setError("Netzwerkfehler beim Speichern.");
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete(answerId: string) {
    if (deletingId) return;
    setDeletingId(answerId);
    setError(null);

    try {
      const voterToken = await getOrCreateVoterToken();
      const res = await fetch("/api/custom-answers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answerId, voterToken }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      setDeletingId(null);
      setDeleteConfirmId(null);

      if (!res.ok) {
        setError(json.error ?? "Antwort konnte nicht gelöscht werden.");
        return;
      }

      if (editTarget?.id === answerId) {
        cancelEdit();
      }
      await loadAnswers();
    } catch {
      setDeletingId(null);
      setDeleteConfirmId(null);
      setError("Netzwerkfehler beim Löschen.");
    }
  }

  async function handleToggleLike(answerId: string) {
    setAnswers((prev) =>
      prev.map((a) => {
        if (a.id !== answerId) return a;
        const nextLiked = !a.liked_by_me;
        return {
          ...a,
          liked_by_me: nextLiked,
          like_count: Math.max(0, a.like_count + (nextLiked ? 1 : -1)),
        };
      }),
    );

    try {
      const voterToken = await getOrCreateVoterToken();
      const res = await fetch("/api/custom-answers/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answerId, voterToken }),
      });
      if (!res.ok) {
        await loadAnswers();
      }
    } catch {
      await loadAnswers();
    }
  }

  const visibleAnswers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? answers.filter(
          (a) =>
            a.body.toLowerCase().includes(q) ||
            a.author_label.toLowerCase().includes(q),
        )
      : [...answers];

    filtered.sort((a, b) => {
      if (sortMode === "top") {
        if (b.like_count !== a.like_count) return b.like_count - a.like_count;
        return (
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
      if (sortMode === "old") {
        return (
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
      }
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });

    return filtered;
  }, [answers, searchQuery, sortMode]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="h-4.5 w-4.5 text-fuchsia-600 dark:text-fuchsia-400" />
            <CardTitle>Eigene Antworten der Community</CardTitle>
          </div>
          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-600 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
            {formatNumber(answers.length)}
          </span>
        </div>
        <CardDescription>
          Keine passende Option dabei? Verfasse deine eigene Antwort und like
          Beiträge anderer (YouTube-Kommentar-Stil).
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {/* Composer */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
          {editTarget && (
            <EditComposerBar
              editTarget={editTarget}
              onCancel={cancelEdit}
              label="Eigene Antwort bearbeiten"
            />
          )}

          {!currentUserId && !editTarget && (
            <input
              type="text"
              maxLength={40}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Dein Name (optional, sonst „Gast“)"
              disabled={submitting}
              className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 sm:max-w-xs"
            />
          )}

          <textarea
            rows={2}
            maxLength={500}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && editTarget) {
                e.preventDefault();
                cancelEdit();
              }
            }}
            placeholder={
              editTarget
                ? "Antwort bearbeiten... (Esc zum Abbrechen)"
                : "Deine eigene Antwortmöglichkeit oder Meinung..."
            }
            disabled={submitting}
            className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-400">
              {body.trim().length}/500
              {editTarget ? " · Esc zum Abbrechen" : ""}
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
                  <span>
                    {submitting ? "Wird gepostet..." : "Eigene Antwort posten"}
                  </span>
                </>
              )}
            </Button>
          </div>
        </form>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
          >
            {error}
          </p>
        )}

        {/* Search & Sort toolbar */}
        <div className="flex flex-col gap-2.5 border-t border-zinc-100 pt-3 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Eigene Antworten durchsuchen..."
              className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "top", label: "Top (Meiste Likes)" },
                { key: "new", label: "Neueste" },
                { key: "old", label: "Älteste" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSortMode(tab.key)}
                className={cn(
                  "rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer",
                  sortMode === tab.key
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Answers List */}
        {loading ? (
          <div className="space-y-2.5">
            <div className="h-16 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800/60" />
            <div className="h-16 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800/60" />
          </div>
        ) : visibleAnswers.length === 0 ? (
          <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
            {searchQuery.trim()
              ? "Keine passenden eigenen Antworten gefunden."
              : "Noch keine eigenen Antworten – mach den Anfang!"}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {visibleAnswers.map((ans) => {
              const isSelf =
                ans.is_mine ||
                Boolean(currentUserId && ans.author_id === currentUserId);
              const canMessageAuthor = Boolean(
                currentUserId && ans.author_id && !isSelf,
              );
              const isConfirmingDelete = deleteConfirmId === ans.id;

              return (
                <li
                  key={ans.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-zinc-200/70 bg-zinc-50/50 p-3.5 dark:border-zinc-800/80 dark:bg-zinc-950/40"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-600 to-violet-600 text-[11px] font-semibold text-white">
                      {getInitials(ans.author_label)}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {canMessageAuthor ? (
                          <Link
                            href={`/messages/${ans.author_id}`}
                            className="text-xs font-semibold text-zinc-900 hover:text-violet-600 hover:underline dark:text-zinc-100 dark:hover:text-violet-400"
                          >
                            {ans.author_label}
                          </Link>
                        ) : (
                          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {ans.author_label}
                            {isSelf && (
                              <span className="ml-1 text-[11px] font-normal text-zinc-400">
                                (Du)
                              </span>
                            )}
                          </span>
                        )}
                        <span className="text-[11px] text-zinc-400">
                          {formatRelativeTime(ans.created_at)}
                        </span>
                        {ans.edited_at && (
                          <span className="text-[11px] italic text-zinc-400">
                            Bearbeitet
                          </span>
                        )}
                      </div>

                      <p className="whitespace-pre-wrap break-words text-sm text-zinc-800 dark:text-zinc-200">
                        {ans.body}
                      </p>

                      {isSelf && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1.5 rounded-xl bg-rose-50 px-2 py-1 text-[11px] dark:bg-rose-950/50">
                              <span className="font-medium text-rose-700 dark:text-rose-300">
                                Antwort löschen?
                              </span>
                              <button
                                type="button"
                                disabled={deletingId === ans.id}
                                onClick={() => void handleConfirmDelete(ans.id)}
                                className="rounded-lg bg-rose-600 px-2 py-0.5 font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                              >
                                {deletingId === ans.id ? "..." : "Ja"}
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === ans.id}
                                onClick={() => setDeleteConfirmId(null)}
                                className="rounded-lg px-1.5 py-0.5 font-medium text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                              >
                                Abbrechen
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(ans)}
                                aria-label="Eigene Antwort bearbeiten"
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium text-zinc-500 transition hover:bg-amber-100/80 hover:text-amber-800 dark:text-zinc-400 dark:hover:bg-amber-950/50 dark:hover:text-amber-300 cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>Bearbeiten</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(ans.id)}
                                aria-label="Eigene Antwort löschen"
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium text-zinc-500 transition hover:bg-rose-100/80 hover:text-rose-700 dark:text-zinc-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Löschen</span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleLike(ans.id)}
                    aria-pressed={ans.liked_by_me}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer",
                      ans.liked_by_me
                        ? "border-violet-400 bg-violet-50 text-violet-700 dark:border-violet-600 dark:bg-violet-950/60 dark:text-violet-300"
                        : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800",
                    )}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span className="tabular-nums">
                      {formatNumber(ans.like_count)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
