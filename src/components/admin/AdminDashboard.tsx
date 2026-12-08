"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  BarChart3,
  Check,
  Clock,
  ExternalLink,
  Megaphone,
  MessageSquare,
  MessageSquareHeart,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Vote,
} from "lucide-react";
import {
  adminDeleteFeedbackAction,
  adminDeletePollAction,
  adminEndPollNowAction,
  adminUpdateSettingsAction,
} from "@/app/(app)/admin/actions";
import {
  formatNumber,
  formatShortDateTime,
  getPollStatus,
} from "@/lib/poll-utils";
import { StatusBadge } from "@/components/poll/StatusBadge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/lib/utils";

export interface AdminStats {
  total_users: number;
  total_polls: number;
  active_polls: number;
  total_votes: number;
  total_comments: number;
  total_feedback: number;
}

export interface AdminPollItem {
  id: string;
  title: string;
  created_at: string;
  ends_at: string | null;
  creator_username: string;
  creator_display_name: string | null;
  total_votes: number;
  comment_count: number;
}

export interface AdminFeedbackItem {
  id: string;
  category: string;
  message: string;
  created_at: string;
  author_username: string | null;
  author_display_name: string | null;
}

interface AdminDashboardProps {
  initialShowCreditsNav: boolean;
  initialGuestVotingEnabled: boolean;
  initialAnnouncement: string;
  initialStats: AdminStats;
  initialPolls: AdminPollItem[];
  initialFeedback: AdminFeedbackItem[];
}

export function AdminDashboard({
  initialShowCreditsNav,
  initialGuestVotingEnabled,
  initialAnnouncement,
  initialStats,
  initialPolls,
  initialFeedback,
}: AdminDashboardProps) {
  const [showCreditsNav, setShowCreditsNav] = useState(initialShowCreditsNav);
  const [guestVotingEnabled, setGuestVotingEnabled] = useState(
    initialGuestVotingEnabled,
  );
  const [announcement, setAnnouncement] = useState(initialAnnouncement);
  const [savedAnnouncement, setSavedAnnouncement] =
    useState(initialAnnouncement);

  const [stats, setStats] = useState<AdminStats>(initialStats);
  const [polls, setPolls] = useState<AdminPollItem[]>(initialPolls);
  const [feedbackList, setFeedbackList] =
    useState<AdminFeedbackItem[]>(initialFeedback);

  const [pollSearch, setPollSearch] = useState("");
  const [pollFilter, setPollFilter] = useState<"all" | "active" | "ended">(
    "all",
  );
  const [confirmDeletePollId, setConfirmDeletePollId] = useState<string | null>(
    null,
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function notify(msg: string) {
    setError(null);
    setToast(msg);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), 3000);
  }

  async function handleToggleCredits(next: boolean) {
    const prev = showCreditsNav;
    setShowCreditsNav(next);
    const res = await adminUpdateSettingsAction({ showCreditsNav: next });
    if (!res.ok) {
      setShowCreditsNav(prev);
      setError(res.error ?? "Fehler beim Speichern.");
      return;
    }
    notify(
      next
        ? "Credits werden jetzt in der Navigation angezeigt."
        : "Credits wurden aus der Navigation ausgeblendet.",
    );
  }

  async function handleToggleGuestVoting(next: boolean) {
    const prev = guestVotingEnabled;
    setGuestVotingEnabled(next);
    const res = await adminUpdateSettingsAction({ guestVotingEnabled: next });
    if (!res.ok) {
      setGuestVotingEnabled(prev);
      setError(res.error ?? "Fehler beim Speichern.");
      return;
    }
    notify(
      next
        ? "Gast-Abstimmungen ohne Login aktiviert."
        : "Gast-Abstimmungen deaktiviert (Login erforderlich).",
    );
  }

  async function handleSaveAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (savingBanner) return;
    setSavingBanner(true);
    const trimmed = announcement.trim();
    const res = await adminUpdateSettingsAction(
      trimmed
        ? { announcementText: trimmed }
        : { clearAnnouncement: true },
    );
    setSavingBanner(false);
    if (!res.ok) {
      setError(res.error ?? "Ankündigung konnte nicht gespeichert werden.");
      return;
    }
    setSavedAnnouncement(trimmed);
    setAnnouncement(trimmed);
    notify(
      trimmed
        ? "Globales Banner gespeichert."
        : "Globales Banner entfernt.",
    );
  }

  async function handleClearAnnouncement() {
    if (savingBanner) return;
    setSavingBanner(true);
    const res = await adminUpdateSettingsAction({ clearAnnouncement: true });
    setSavingBanner(false);
    if (!res.ok) {
      setError(res.error ?? "Fehler beim Entfernen.");
      return;
    }
    setAnnouncement("");
    setSavedAnnouncement("");
    notify("Globales Banner entfernt.");
  }

  async function handleEndPollNow(pollId: string) {
    setBusyId(pollId);
    const res = await adminEndPollNowAction(pollId);
    setBusyId(null);
    if (!res.ok) {
      setError(res.error ?? "Voting konnte nicht beendet werden.");
      return;
    }
    const nowIso = new Date().toISOString();
    setPolls((prev) =>
      prev.map((p) => (p.id === pollId ? { ...p, ends_at: nowIso } : p)),
    );
    setStats((prev) => ({
      ...prev,
      active_polls: Math.max(0, prev.active_polls - 1),
    }));
    notify("Voting wurde sofort beendet.");
  }

  async function handleDeletePoll(pollId: string) {
    setBusyId(pollId);
    const res = await adminDeletePollAction(pollId);
    setBusyId(null);
    setConfirmDeletePollId(null);
    if (!res.ok) {
      setError(res.error ?? "Voting konnte nicht gelöscht werden.");
      return;
    }
    const target = polls.find((p) => p.id === pollId);
    const wasActive = target ? getPollStatus(target.ends_at) !== "ended" : false;
    setPolls((prev) => prev.filter((p) => p.id !== pollId));
    setStats((prev) => ({
      ...prev,
      total_polls: Math.max(0, prev.total_polls - 1),
      active_polls: wasActive
        ? Math.max(0, prev.active_polls - 1)
        : prev.active_polls,
    }));
    notify("Voting endgültig gelöscht.");
  }

  async function handleDeleteFeedback(feedbackId: string) {
    setBusyId(feedbackId);
    const res = await adminDeleteFeedbackAction(feedbackId);
    setBusyId(null);
    if (!res.ok) {
      setError(res.error ?? "Feedback konnte nicht gelöscht werden.");
      return;
    }
    setFeedbackList((prev) => prev.filter((f) => f.id !== feedbackId));
    setStats((prev) => ({
      ...prev,
      total_feedback: Math.max(0, prev.total_feedback - 1),
    }));
    notify("Feedback-Eintrag entfernt.");
  }

  const filteredPolls = useMemo(() => {
    const q = pollSearch.trim().toLowerCase();
    return polls.filter((p) => {
      const status = getPollStatus(p.ends_at);
      if (pollFilter === "active" && status === "ended") return false;
      if (pollFilter === "ended" && status !== "ended") return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.creator_username.toLowerCase().includes(q) ||
        (p.creator_display_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [polls, pollSearch, pollFilter]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Admin-Dashboard · Nur für Besitzer</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Votify Verwaltung
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Steuere globale Funktionen, blende Menüpunkte ein/aus und moderiere
            laufende oder beendete Votings.
          </p>
        </div>

        {toast && (
          <div
            role="status"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{toast}</span>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Nutzer", value: stats.total_users, icon: Users },
          { label: "Votings", value: stats.total_polls, icon: BarChart3 },
          { label: "Aktiv", value: stats.active_polls, icon: Clock },
          { label: "Stimmen", value: stats.total_votes, icon: Vote },
          { label: "Kommentare", value: stats.total_comments, icon: MessageSquare },
          { label: "Feedback", value: stats.total_feedback, icon: MessageSquareHeart },
        ].map(({ label, value, icon: Icon }) => (
          <Card key={label}>
            <CardContent className="flex flex-col gap-1 p-4">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-xs font-medium">{label}</span>
                <Icon className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              </div>
              <p className="text-xl font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
                {formatNumber(value)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Platform Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Plattform-Einstellungen</CardTitle>
          <CardDescription>
            Änderungen gelten sofort global für alle Besucher von Votify.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
            <div className="flex items-start gap-3">
              <Award className="mt-0.5 h-5 w-5 shrink-0 text-fuchsia-600 dark:text-fuchsia-400" />
              <div>
                <label
                  htmlFor="admin-switch-credits"
                  className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100 cursor-pointer"
                >
                  „Credits“-Menüpunkt in der Navigation anzeigen
                </label>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Blendet den Link zu{" "}
                  <Link href="/credits" className="underline">
                    /credits
                  </Link>{" "}
                  in der Sidebar und im mobilen „Mehr“-Menü ein oder aus.
                </p>
              </div>
            </div>
            <Switch
              id="admin-switch-credits"
              checked={showCreditsNav}
              onCheckedChange={(v) => void handleToggleCredits(v)}
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
            <div className="flex items-start gap-3">
              <UserCheck className="mt-0.5 h-5 w-5 shrink-0 text-violet-600 dark:text-violet-400" />
              <div>
                <label
                  htmlFor="admin-switch-guests"
                  className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100 cursor-pointer"
                >
                  Gast-Abstimmungen ohne Login erlauben
                </label>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Wenn deaktiviert, können nur angemeldete Nutzer abstimmen.
                </p>
              </div>
            </div>
            <Switch
              id="admin-switch-guests"
              checked={guestVotingEnabled}
              onCheckedChange={(v) => void handleToggleGuestVoting(v)}
            />
          </div>

          {/* Global Announcement Banner */}
          <form
            onSubmit={handleSaveAnnouncement}
            className="flex flex-col gap-2.5 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50"
          >
            <label
              htmlFor="admin-announcement"
              className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100"
            >
              <Megaphone className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              <span>Globales Hinweis-Banner (optional)</span>
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="admin-announcement"
                type="text"
                maxLength={240}
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                placeholder="z. B. Willkommen auf Votify! Neu: Gruppenchats & Dark Mode..."
                className="h-10 flex-1 rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <div className="flex gap-2">
                <Button type="submit" disabled={savingBanner}>
                  {savingBanner ? "Speichert..." : "Speichern"}
                </Button>
                {savedAnnouncement && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingBanner}
                    onClick={() => void handleClearAnnouncement()}
                  >
                    Entfernen
                  </Button>
                )}
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Polls Moderation */}
      <Card>
        <CardHeader>
          <CardTitle>Votings verwalten ({polls.length})</CardTitle>
          <CardDescription>
            Beende laufende Votings vorzeitig oder lösche beliebige Abstimmungen
            (auch aktive und Never-ending Votings) vollständig.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={pollSearch}
                onChange={(e) => setPollSearch(e.target.value)}
                placeholder="Votings oder Ersteller suchen..."
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: "all", label: "Alle" },
                  { key: "active", label: "Aktiv / Never-ending" },
                  { key: "ended", label: "Beendet" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setPollFilter(tab.key)}
                  className={cn(
                    "rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer",
                    pollFilter === tab.key
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredPolls.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Keine passenden Votings gefunden.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {filteredPolls.map((p) => {
                const status = getPollStatus(p.ends_at);
                const creator =
                  p.creator_display_name?.trim() || `@${p.creator_username}`;
                const isBusy = busyId === p.id;
                const isConfirming = confirmDeletePollId === p.id;

                return (
                  <li
                    key={p.id}
                    className="flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-950/40"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge endsAt={p.ends_at} />
                        <span className="text-xs text-zinc-500">
                          von <strong>{creator}</strong> ·{" "}
                          {formatShortDateTime(p.created_at)}
                        </span>
                      </div>

                      <Link
                        href={`/poll/${p.id}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-900 hover:text-violet-600 hover:underline dark:text-zinc-100 dark:hover:text-violet-400"
                      >
                        <span className="truncate">{p.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                      </Link>

                      <div className="flex items-center gap-3 text-xs text-zinc-500 tabular-nums">
                        <span>{formatNumber(p.total_votes)} Stimmen</span>
                        <span>{formatNumber(p.comment_count)} Kommentare</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {status !== "ended" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => void handleEndPollNow(p.id)}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          <span>Jetzt beenden</span>
                        </Button>
                      )}

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 dark:border-rose-900/60 dark:bg-rose-950/40">
                          <span className="text-xs font-medium text-rose-800 dark:text-rose-200">
                            Endgültig löschen?
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            disabled={isBusy}
                            onClick={() => void handleDeletePoll(p.id)}
                          >
                            {isBusy ? "..." : "Ja, löschen"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isBusy}
                            onClick={() => setConfirmDeletePollId(null)}
                          >
                            Nein
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          disabled={isBusy}
                          onClick={() => setConfirmDeletePollId(p.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Löschen</span>
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Feedback Moderation */}
      <Card>
        <CardHeader>
          <CardTitle>Eingegangenes Feedback ({feedbackList.length})</CardTitle>
          <CardDescription>
            Rückmeldungen aus dem Feedback-Formular der Nutzer.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {feedbackList.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Aktuell liegt kein Feedback vor.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {feedbackList.map((fb) => {
                const author =
                  fb.author_display_name?.trim() ||
                  (fb.author_username ? `@${fb.author_username}` : "Gast");
                const categoryLabel =
                  fb.category === "bug"
                    ? "Bug"
                    : fb.category === "feature"
                      ? "Feature-Wunsch"
                      : "Sonstiges";

                return (
                  <li
                    key={fb.id}
                    className="flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-4 sm:flex-row sm:items-start sm:justify-between dark:border-zinc-800 dark:bg-zinc-950/40"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 font-semibold",
                            fb.category === "bug"
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                              : fb.category === "feature"
                                ? "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300"
                                : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
                          )}
                        >
                          {categoryLabel}
                        </span>
                        <span className="text-zinc-500">
                          von <strong>{author}</strong> ·{" "}
                          {formatShortDateTime(fb.created_at)}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-sm text-zinc-800 dark:text-zinc-200">
                        {fb.message}
                      </p>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === fb.id}
                      onClick={() => void handleDeleteFeedback(fb.id)}
                      className="shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Erledigt / Löschen</span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
