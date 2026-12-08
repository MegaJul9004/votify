"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  MessageCircle,
  Search,
  Share2,
  ShieldAlert,
  ShieldBan,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getInitials } from "@/components/app-shell/nav-items";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

export interface FriendUser {
  id: string;
  username: string;
  display_name: string | null;
  friend_code: string | null;
}

export interface FriendshipItem {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted" | "declined";
  otherUser: FriendUser;
}

interface SocialHubProps {
  currentUserId: string;
  myFriendCode: string;
  initialFriendships: FriendshipItem[];
  initialAddCode?: string;
}

export function SocialHub({
  currentUserId,
  myFriendCode,
  initialFriendships,
  initialAddCode = "",
}: SocialHubProps) {
  const [friendships, setFriendships] =
    useState<FriendshipItem[]>(initialFriendships);
  const [searchQuery, setSearchQuery] = useState(initialAddCode);
  const [searchResults, setSearchResults] = useState<FriendUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(Boolean(initialAddCode));

  const runSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setSearching(true);
    const { data, error } = await supabase.rpc("search_users", {
      p_query: trimmed,
    });
    setSearching(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setSearchResults((data ?? []) as FriendUser[]);
  }, []);

  useEffect(() => {
    if (initialAddCode.trim().length >= 2) {
      void runSearch(initialAddCode);
    }
  }, [initialAddCode, runSearch]);

  const reloadFriendships = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;

    const { data: rows } = await supabase
      .from("friendships")
      .select("*")
      .or(`requester_id.eq.${currentUserId},addressee_id.eq.${currentUserId}`)
      .neq("status", "declined");

    if (!rows || rows.length === 0) {
      setFriendships([]);
      return;
    }

    const otherIds = rows.map((r) =>
      r.requester_id === currentUserId ? r.addressee_id : r.requester_id,
    );

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, display_name, friend_code")
      .in("id", otherIds);

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

    const hydrated: FriendshipItem[] = [];
    for (const r of rows) {
      const otherId =
        r.requester_id === currentUserId ? r.addressee_id : r.requester_id;
      const otherUser = profileMap.get(otherId);
      if (otherUser) {
        hydrated.push({
          id: r.id,
          requester_id: r.requester_id,
          addressee_id: r.addressee_id,
          status: r.status,
          otherUser,
        });
      }
    }
    setFriendships(hydrated);
  }, [currentUserId]);

  async function handleShare() {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/social?add=${encodeURIComponent(myFriendCode)}`
        : "";
    const shareText = `Füge mich auf Votify als Freund hinzu! Mein Freundescode: ${myFriendCode}`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Votify Freundescode",
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg("Kopieren nicht möglich – bitte Code manuell markieren.");
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(myFriendCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg("Kopieren fehlgeschlagen.");
    }
  }

  async function handleSendRequest(targetUserId: string) {
    const supabase = createClient();
    if (!supabase) return;
    setErrorMsg(null);
    setStatusMsg(null);

    const { error } = await supabase.from("friendships").insert({
      requester_id: currentUserId,
      addressee_id: targetUserId,
      status: "pending",
    });

    if (error) {
      if (error.code === "23505") {
        setErrorMsg("Es besteht bereits eine Anfrage oder Freundschaft.");
      } else {
        setErrorMsg(error.message);
      }
      return;
    }

    setStatusMsg("Freundschaftsanfrage gesendet!");
    await reloadFriendships();
  }

  async function handleRespond(
    friendshipId: string,
    status: "accepted" | "declined",
  ) {
    const supabase = createClient();
    if (!supabase) return;
    setErrorMsg(null);

    if (status === "declined") {
      await supabase.from("friendships").delete().eq("id", friendshipId);
    } else {
      await supabase
        .from("friendships")
        .update({ status: "accepted" })
        .eq("id", friendshipId);
    }

    await reloadFriendships();
  }

  async function handleRemoveFriendship(friendshipId: string) {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from("friendships").delete().eq("id", friendshipId);
    await reloadFriendships();
  }

  async function handleBlockUser(
    targetUserId: string,
    level: "full" | "dm_only",
    friendshipId?: string,
  ) {
    const supabase = createClient();
    if (!supabase) return;
    setErrorMsg(null);

    const { error } = await supabase.from("user_blocks").upsert(
      {
        blocker_id: currentUserId,
        blocked_id: targetUserId,
        block_level: level,
      },
      { onConflict: "blocker_id,blocked_id" },
    );

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    if (level === "full" && friendshipId) {
      await supabase.from("friendships").delete().eq("id", friendshipId);
    }

    setStatusMsg(
      level === "full"
        ? "Nutzer wurde komplett blockiert."
        : "Privatnachrichten für diesen Nutzer wurden blockiert.",
    );
    await reloadFriendships();
  }

  const incoming = friendships.filter(
    (f) => f.status === "pending" && f.addressee_id === currentUserId,
  );
  const outgoing = friendships.filter(
    (f) => f.status === "pending" && f.requester_id === currentUserId,
  );
  const accepted = friendships.filter((f) => f.status === "accepted");

  const linkedUserIds = new Set(friendships.map((f) => f.otherUser.id));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Soziales & Freunde
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Teile deinen Freundescode, finde Freunde und sieh ihre Abstimmungen.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          size="md"
        >
          <UserPlus className="h-4 w-4" />
          <span>Freund hinzufügen</span>
        </Button>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Own Friend Code + Native Web Share */}
      <Card className="overflow-hidden border-violet-200/80 dark:border-violet-800/50">
        <CardContent className="flex flex-col gap-4 bg-gradient-to-br from-violet-600/10 via-purple-600/5 to-fuchsia-600/10 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
              Dein persönlicher Freundescode
            </span>
            <p className="font-mono text-2xl font-bold tracking-wider text-zinc-900 dark:text-zinc-50">
              {myFriendCode}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Teile deinen Code oder Link per AirDrop, WhatsApp & Messenger.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={handleShare}>
              <Share2 className="h-4 w-4" />
              <span>Code / Link teilen</span>
            </Button>
            <Button type="button" variant="outline" onClick={handleCopyCode}>
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span>Kopiert!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Code kopieren</span>
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Add Friend Search */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Freund suchen & einladen</CardTitle>
            <CardDescription>
              Gib einen Freundescode (z. B. VTF-A1B2C3), Benutzernamen oder
              Anzeigenamen ein.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(searchQuery);
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Freundescode, @username oder Name..."
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white pr-3.5 pl-10 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <Button type="submit" disabled={searching || searchQuery.trim().length < 2}>
                {searching ? "Suche..." : "Suchen"}
              </Button>
            </form>

            {searchResults.length > 0 && (
              <ul className="divide-y divide-zinc-200/80 rounded-2xl border border-zinc-200/80 dark:divide-zinc-800 dark:border-zinc-800">
                {searchResults.map((u) => {
                  const name = u.display_name?.trim() || `@${u.username}`;
                  const alreadyLinked = linkedUserIds.has(u.id);

                  return (
                    <li
                      key={u.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-xs font-semibold text-white">
                          {getInitials(name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {name}
                          </p>
                          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                            @{u.username}
                            {u.friend_code ? ` · ${u.friend_code}` : ""}
                          </p>
                        </div>
                      </div>

                      {alreadyLinked ? (
                        <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          Bereits verknüpft
                        </span>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void handleSendRequest(u.id)}
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Anfrage senden</span>
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Incoming Friend Requests */}
      {incoming.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Offene Freundschaftsanfragen ({incoming.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {incoming.map((req) => {
                const name =
                  req.otherUser.display_name?.trim() ||
                  `@${req.otherUser.username}`;
                return (
                  <li
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-xs font-semibold text-white">
                        {getInitials(name)}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {name}
                        </p>
                        <p className="text-xs text-zinc-500">
                          @{req.otherUser.username}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleRespond(req.id, "accepted")}
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Annehmen</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleRespond(req.id, "declined")}
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Ablehnen</span>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Outgoing Friend Requests */}
      {outgoing.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Gesendete Anfragen ({outgoing.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {outgoing.map((req) => {
                const name =
                  req.otherUser.display_name?.trim() ||
                  `@${req.otherUser.username}`;
                return (
                  <li
                    key={req.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 px-3.5 py-2.5 text-sm dark:border-zinc-800"
                  >
                    <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                      {name}{" "}
                      <span className="text-xs text-zinc-400">
                        @{req.otherUser.username}
                      </span>
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleRemoveFriendship(req.id)}
                    >
                      Zurückziehen
                    </Button>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Friends List */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Users className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
            <CardTitle className="text-base">
              Freundesliste ({accepted.length})
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {accepted.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Noch keine Freunde hinzugefügt. Teile deinen Code oder nutze
              „Freund hinzufügen“!
            </p>
          ) : (
            <ul className="space-y-2.5">
              {accepted.map((fr) => {
                const name =
                  fr.otherUser.display_name?.trim() ||
                  `@${fr.otherUser.username}`;
                return (
                  <li
                    key={fr.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/40"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-xs font-semibold text-white">
                        {getInitials(name)}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {name}
                        </p>
                        <p className="text-xs text-zinc-500">
                          @{fr.otherUser.username}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/messages/${fr.otherUser.id}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 text-xs font-medium text-white shadow-2xs transition hover:from-violet-500 hover:to-fuchsia-500"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Nachricht</span>
                      </Link>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        title="Privatnachrichten blockieren (Nur DMs sperren)"
                        onClick={() =>
                          void handleBlockUser(fr.otherUser.id, "dm_only")
                        }
                      >
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                        <span className="hidden sm:inline">DMs sperren</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        title="Komplett blockieren (Vollständige Sperre)"
                        onClick={() =>
                          void handleBlockUser(fr.otherUser.id, "full", fr.id)
                        }
                      >
                        <ShieldBan className="h-3.5 w-3.5 text-rose-600" />
                        <span className="hidden sm:inline">Blockieren</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        title="Freund entfernen"
                        onClick={() => void handleRemoveFriendship(fr.id)}
                      >
                        <UserMinus className="h-3.5 w-3.5 text-zinc-500" />
                      </Button>
                    </div>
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
