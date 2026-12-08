"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Lock, LogIn, Users } from "lucide-react";
import type { Poll, PollOption } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import {
  collectBrowserFingerprint,
  getLocalVotedOption,
  getOrCreateVoterToken,
  saveLocalVotedOption,
} from "@/lib/voter-identity";
import {
  formatShortDateTime,
  getOptionColor,
  getPollStatus,
} from "@/lib/poll-utils";
import { StatusBadge } from "@/components/poll/StatusBadge";
import {
  ResultsPanel,
  type ResultOptionItem,
} from "@/components/poll/ResultsPanel";
import { VoterList, type VoterEntry } from "@/components/poll/VoterList";
import { CustomAnswersSection } from "@/components/poll/CustomAnswersSection";
import { CommentsSection } from "@/components/comments/CommentsSection";
import { getInitials } from "@/components/app-shell/nav-items";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

interface PollDetailProps {
  poll: Poll;
  creator: {
    id: string;
    username: string;
    display_name: string | null;
  };
  options: PollOption[];
  initialResults: { option_id: string; vote_count: number }[];
  initialMyVote: string | null;
  initialVoters: VoterEntry[];
  friendVotes?: VoterEntry[];
  currentUser: { id: string } | null;
  defaultShowName: boolean;
  guestVotingEnabled?: boolean;
}

export function PollDetail({
  poll,
  creator,
  options,
  initialResults,
  initialMyVote,
  initialVoters,
  friendVotes = [],
  currentUser,
  defaultShowName,
  guestVotingEnabled = true,
}: PollDetailProps) {
  const [results, setResults] = useState(initialResults);
  const [myVote, setMyVote] = useState<string | null>(initialMyVote);
  const [voters, setVoters] = useState<VoterEntry[]>(initialVoters);

  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showUsername, setShowUsername] = useState<boolean>(defaultShowName);
  const [submitting, setSubmitting] = useState(false);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [voteSuccessToast, setVoteSuccessToast] = useState(false);

  const [status, setStatus] = useState(() => getPollStatus(poll.ends_at));

  useEffect(() => {
    setStatus(getPollStatus(poll.ends_at));
    if (!poll.ends_at) return;
    const endMs = new Date(poll.ends_at).getTime();
    if (Number.isNaN(endMs) || endMs <= Date.now()) return;

    const timer = setInterval(() => {
      if (Date.now() >= endMs) {
        setStatus("ended");
        clearInterval(timer);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [poll.ends_at]);

  const refreshResults = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;

    const { data: resData } = await supabase.rpc("get_poll_results", {
      p_poll_id: poll.id,
    });
    if (resData) {
      setResults(
        resData.map((r) => ({
          option_id: r.option_id,
          vote_count: Number(r.vote_count ?? 0),
        })),
      );
    }

    if (poll.voter_list_public) {
      const { data: votersData } = await supabase.rpc("get_poll_voters", {
        p_poll_id: poll.id,
      });
      if (votersData) {
        setVoters(votersData as VoterEntry[]);
      }
    }
  }, [poll.id, poll.voter_list_public]);

  // Poll results every 15 s while poll is active or endless
  useEffect(() => {
    if (status === "ended") return;
    const id = setInterval(() => {
      void refreshResults();
    }, 15000);
    return () => clearInterval(id);
  }, [status, refreshResults]);

  const sortedOptions = useMemo(
    () => [...options].sort((a, b) => a.position - b.position),
    [options],
  );

  const resultItems: ResultOptionItem[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of results) {
      counts.set(r.option_id, Number(r.vote_count ?? 0));
    }
    return sortedOptions.map((opt) => ({
      id: opt.id,
      label: opt.label,
      image_url: opt.image_url,
      position: opt.position,
      count: counts.get(opt.id) ?? 0,
    }));
  }, [sortedOptions, results]);

  const myVotedOption = sortedOptions.find((o) => o.id === myVote);
  const canVote = Boolean(
    !myVote && status !== "ended" && (currentUser || guestVotingEnabled),
  );
  const creatorLabel =
    creator.display_name?.trim() || `@${creator.username}`;

  useEffect(() => {
    if (initialMyVote) {
      void saveLocalVotedOption(poll.id, initialMyVote);
      return;
    }

    let cancelled = false;

    async function verifyExistingVote() {
      const localOption = await getLocalVotedOption(poll.id);
      if (!cancelled && localOption) {
        setMyVote(localOption);
        return;
      }

      try {
        const [voterToken, clientFingerprint] = await Promise.all([
          getOrCreateVoterToken(),
          collectBrowserFingerprint(),
        ]);

        const res = await fetch("/api/votes/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pollId: poll.id,
            voterToken,
            clientFingerprint,
          }),
        });

        if (!res.ok) return;
        const json = (await res.json()) as { optionId?: string | null };
        if (!cancelled && json.optionId) {
          setMyVote(json.optionId);
          await saveLocalVotedOption(poll.id, json.optionId);
        }
      } catch {
        // Ignore network errors on background check
      }
    }

    void verifyExistingVote();

    return () => {
      cancelled = true;
    };
  }, [initialMyVote, poll.id]);

  async function handleCastVote() {
    if (!canVote || !selectedOption || submitting) return;

    setSubmitting(true);
    setVoteError(null);

    try {
      const [voterToken, clientFingerprint] = await Promise.all([
        getOrCreateVoterToken(),
        collectBrowserFingerprint(),
      ]);

      const res = await fetch("/api/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pollId: poll.id,
          optionId: selectedOption,
          showUsername: currentUser
            ? poll.voter_list_public
              ? showUsername
              : defaultShowName
            : false,
          voterToken,
          clientFingerprint,
        }),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        alreadyVoted?: boolean;
        optionId?: string | null;
      };

      if (!res.ok) {
        if (json.alreadyVoted && json.optionId) {
          setMyVote(json.optionId);
          await saveLocalVotedOption(poll.id, json.optionId);
        }
        setVoteError(
          json.error ?? "Deine Stimme konnte nicht gespeichert werden.",
        );
        setSubmitting(false);
        return;
      }

      await saveLocalVotedOption(poll.id, selectedOption);
      setMyVote(selectedOption);
      setVoteSuccessToast(true);
      setSubmitting(false);
      await refreshResults();
    } catch {
      setVoteError("Netzwerkfehler beim Abstimmen. Bitte versuche es erneut.");
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Zurück zum Dashboard</span>
        </Link>
      </div>

      <Card className="overflow-hidden">
        {poll.cover_image_url && (
          <div className="overflow-hidden border-b border-zinc-200/80 dark:border-zinc-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={poll.cover_image_url}
              alt={poll.title}
              className="max-h-72 w-full object-cover"
            />
          </div>
        )}

        <CardContent className="flex flex-col gap-6 p-5 sm:p-7">
          {/* Header */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge endsAt={poll.ends_at} />
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                von <strong>{creatorLabel}</strong> ·{" "}
                {formatShortDateTime(poll.created_at)}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
              {poll.title}
            </h1>

            {poll.description && (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                {poll.description}
              </p>
            )}
          </div>

          {voteSuccessToast && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Deine Stimme wurde gezählt – sie ist jetzt gesperrt.</span>
            </div>
          )}

          {voteError && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {voteError}
            </div>
          )}

          {/* Voting UI */}
          {canVote && (
            <div className="space-y-4 rounded-2xl border border-violet-200/80 bg-violet-50/40 p-4 sm:p-5 dark:border-violet-800/40 dark:bg-violet-950/20">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Wähle deine Option (1 Stimme, danach gesperrt)
              </h2>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {sortedOptions.map((opt, idx) => {
                  const color = getOptionColor(idx);
                  const selected = selectedOption === opt.id;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedOption(opt.id)}
                      disabled={submitting}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer",
                        selected
                          ? "border-violet-600 bg-white ring-2 ring-violet-500/25 dark:border-violet-400 dark:bg-zinc-900"
                          : "border-zinc-200 bg-white/80 hover:border-violet-300 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700",
                      )}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      {opt.image_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={opt.image_url}
                          alt={opt.label}
                          className="h-11 w-11 shrink-0 rounded-xl object-cover"
                        />
                      )}
                      <span className="min-w-0 flex-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {currentUser && poll.voter_list_public && (
                <label className="flex cursor-pointer items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={showUsername}
                    onChange={(e) => setShowUsername(e.target.checked)}
                    disabled={submitting}
                    className="h-4 w-4 rounded border-zinc-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span>Meinen Namen in der öffentlichen Stimmenliste anzeigen</span>
                </label>
              )}

              <Button
                type="button"
                size="lg"
                disabled={!selectedOption || submitting}
                onClick={handleCastVote}
                className="w-full sm:w-auto"
              >
                {submitting ? "Stimme wird gezählt..." : "Stimme abgeben"}
              </Button>

              {!currentUser && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Du stimmst anonym als Gast ab.{" "}
                  <Link
                    href={`/login?next=/poll/${poll.id}`}
                    className="font-medium text-violet-600 hover:underline dark:text-violet-400"
                  >
                    Optional anmelden
                  </Link>
                  , um eigene Votings zu erstellen oder im Fraktions-Chat mitzuschreiben.
                </p>
              )}
            </div>
          )}

          {!currentUser && !guestVotingEnabled && !myVote && status !== "ended" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                Melde dich an, um deine Stimme abzugeben.
              </p>
              <Link
                href={`/login?next=/poll/${poll.id}`}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:from-violet-500 hover:to-fuchsia-500"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Zum Abstimmen anmelden</span>
              </Link>
            </div>
          )}

          {myVotedOption && (
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-300">
              <Lock className="h-3.5 w-3.5" />
              <span>Du hast für „{myVotedOption.label}“ gestimmt</span>
            </div>
          )}

          {/* Results */}
          <ResultsPanel
            pollId={poll.id}
            options={resultItems}
            highlightId={myVote}
            headingLabel={
              status === "ended" ? "Endergebnis" : "Zwischenergebnis"
            }
          />

          {/* Friends who voted */}
          {friendVotes.length > 0 && (
            <div className="rounded-2xl border border-violet-200/70 bg-violet-50/40 p-4 dark:border-violet-800/40 dark:bg-violet-950/20">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-violet-900 dark:text-violet-200">
                <Users className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <span>Freunde, die abgestimmt haben ({friendVotes.length})</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {friendVotes.map((fv) => {
                  const optIdx = sortedOptions.findIndex(
                    (o) => o.id === fv.option_id,
                  );
                  const opt = optIdx >= 0 ? sortedOptions[optIdx] : null;
                  const color = getOptionColor(Math.max(0, optIdx));
                  const name = fv.display_name?.trim() || `@${fv.username}`;

                  return (
                    <Link
                      key={fv.user_id}
                      href={`/messages/${fv.user_id}`}
                      className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs transition hover:border-violet-400 dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-[9px] font-semibold text-white">
                        {getInitials(name)}
                      </span>
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {name}
                      </span>
                      {opt && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span className="max-w-[110px] truncate">
                            {opt.label}
                          </span>
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Public Voter List */}
          {poll.voter_list_public && (
            <VoterList
              options={sortedOptions}
              voters={voters}
              currentUserId={currentUser?.id ?? null}
            />
          )}
        </CardContent>
      </Card>

      {poll.allow_custom_answers && (
        <CustomAnswersSection
          pollId={poll.id}
          currentUserId={currentUser?.id ?? null}
        />
      )}

      <CommentsSection
        pollId={poll.id}
        options={sortedOptions}
        currentUser={currentUser}
        myVoteOptionId={myVote}
      />
    </div>
  );
}
