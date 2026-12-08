"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Lock,
  MessageCircle,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatRelativeTime } from "@/lib/poll-utils";
import { getInitials } from "@/components/app-shell/nav-items";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

export interface ConversationItem {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  last_body: string;
  last_at: string;
  last_sender_id: string;
  unread_count: number;
}

export interface GroupChatItem {
  group_id: string;
  name: string;
  member_count: number;
  last_body: string | null;
  last_at: string;
  last_sender_name: string | null;
}

interface SearchUserResult {
  id: string;
  username: string;
  display_name: string | null;
  friend_code: string | null;
}

interface MessagesHubProps {
  currentUserId: string;
  conversations: ConversationItem[];
  groups: GroupChatItem[];
}

export function MessagesHub({
  currentUserId,
  conversations,
  groups,
}: MessagesHubProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"dm" | "groups">("dm");
  const [modalMode, setModalMode] = useState<"none" | "new_dm" | "new_group">(
    "none",
  );

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchUserResult[]>([]);
  const [searching, setSearching] = useState(false);

  const [groupName, setGroupName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<SearchUserResult[]>(
    [],
  );
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runSearch(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setSearching(true);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc("search_users", {
      p_query: trimmed,
    });
    setSearching(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setResults((data ?? []) as SearchUserResult[]);
  }

  function toggleMember(user: SearchUserResult) {
    setSelectedMembers((prev) =>
      prev.some((m) => m.id === user.id)
        ? prev.filter((m) => m.id !== user.id)
        : [...prev, user],
    );
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (creatingGroup) return;

    const trimmedName = groupName.trim();
    if (trimmedName.length < 1 || trimmedName.length > 80) {
      setError("Bitte gib einen Gruppennamen (1–80 Zeichen) ein.");
      return;
    }
    if (selectedMembers.length === 0) {
      setError("Bitte wähle mindestens ein weiteres Mitglied aus.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setCreatingGroup(true);
    setError(null);

    const { data: groupId, error: rpcError } = await supabase.rpc(
      "create_group_chat",
      {
        p_name: trimmedName,
        p_member_ids: selectedMembers.map((m) => m.id),
      },
    );

    setCreatingGroup(false);

    if (rpcError || !groupId) {
      setError(rpcError?.message ?? "Gruppe konnte nicht erstellt werden.");
      return;
    }

    router.push(`/messages/group/${groupId}`);
  }

  function openModal(mode: "new_dm" | "new_group") {
    setModalMode((prev) => (prev === mode ? "none" : mode));
    setQuery("");
    setResults([]);
    setError(null);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Nachrichten
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Ende-zu-Ende-verschlüsselte Direktnachrichten & Gruppenchats.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openModal("new_dm")}
          >
            <MessageCircle className="h-4 w-4" />
            <span>Neuer Chat</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => openModal("new_group")}
          >
            <Plus className="h-4 w-4" />
            <span>Neue Gruppe</span>
          </Button>
        </div>
      </div>

      {/* Create DM or Group panel */}
      {modalMode !== "none" && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                {modalMode === "new_dm"
                  ? "Neuen 1:1-Chat starten"
                  : "Neuen Gruppenchat erstellen"}
              </CardTitle>
              <button
                type="button"
                onClick={() => setModalMode("none")}
                aria-label="Schließen"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <CardDescription>
              Suche Nutzer über ihren Benutzernamen oder Echten Namen.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            {error && (
              <p
                role="alert"
                className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
              >
                {error}
              </p>
            )}

            {modalMode === "new_group" && (
              <Input
                name="groupName"
                label="Gruppenname"
                placeholder="z. B. Döner-Debatte Team"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                maxLength={80}
              />
            )}

            {modalMode === "new_group" && selectedMembers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedMembers.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMember(m)}
                    className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-medium text-violet-800 dark:bg-violet-950/70 dark:text-violet-200 cursor-pointer"
                  >
                    <span>{m.display_name?.trim() || `@${m.username}`}</span>
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={runSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Nach Benutzername oder Name suchen..."
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white pr-3.5 pl-10 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                disabled={searching || query.trim().length < 2}
              >
                {searching ? "..." : "Suchen"}
              </Button>
            </form>

            {results.length > 0 && (
              <ul className="divide-y divide-zinc-200/80 rounded-2xl border border-zinc-200/80 dark:divide-zinc-800 dark:border-zinc-800">
                {results.map((u) => {
                  const name = u.display_name?.trim() || `@${u.username}`;
                  const isSelected = selectedMembers.some((m) => m.id === u.id);

                  return (
                    <li
                      key={u.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-[11px] font-semibold text-white">
                          {getInitials(name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {name}
                          </p>
                          <p className="truncate text-xs text-zinc-500">
                            @{u.username}
                          </p>
                        </div>
                      </div>

                      {modalMode === "new_dm" ? (
                        <Link
                          href={`/messages/${u.id}`}
                          className="inline-flex h-8 items-center rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 text-xs font-medium text-white"
                        >
                          Schreiben
                        </Link>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant={isSelected ? "primary" : "outline"}
                          onClick={() => toggleMember(u)}
                        >
                          {isSelected ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Ausgewählt</span>
                            </>
                          ) : (
                            <span>Hinzufügen</span>
                          )}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {modalMode === "new_group" && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={handleCreateGroup}
                  disabled={
                    creatingGroup ||
                    groupName.trim().length === 0 ||
                    selectedMembers.length === 0
                  }
                >
                  {creatingGroup ? "Gruppe wird erstellt..." : "Gruppe erstellen"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tabs: Direktnachrichten vs Gruppenchats */}
      <div
        role="tablist"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-zinc-200 bg-zinc-100 p-1 sm:max-w-sm dark:border-zinc-800 dark:bg-zinc-950"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "dm"}
          onClick={() => setTab("dm")}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer sm:text-sm",
            tab === "dm"
              ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
          )}
        >
          <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Direktnachrichten ({conversations.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "groups"}
          onClick={() => setTab("groups")}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer sm:text-sm",
            tab === "groups"
              ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
          )}
        >
          <Users className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
          <span>Gruppenchats ({groups.length})</span>
        </button>
      </div>

      {/* Lists */}
      {tab === "dm" ? (
        conversations.length === 0 ? (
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
                  Nutze oben „Neuer Chat“ oder klicke in Kommentaren/Freunden auf
                  einen Namen, um verschlüsselt zu schreiben.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
              {conversations.map((conv) => {
                const name = conv.display_name?.trim() || `@${conv.username}`;
                const isMine = conv.last_sender_id === currentUserId;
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
                            <span className="text-xs font-normal text-zinc-400">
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
        )
      ) : groups.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
              <Users className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Noch keine Gruppenchats
              </h2>
              <p className="max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                Erstelle eine neue Gruppe mit Freunden oder anderen Nutzern, um
                gemeinsam zu diskutieren.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => openModal("new_group")}
            >
              <Plus className="h-4 w-4" />
              <span>Erste Gruppe erstellen</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
            {groups.map((grp) => (
              <li key={grp.group_id}>
                <Link
                  href={`/messages/group/${grp.group_id}`}
                  className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-zinc-50 sm:px-5 dark:hover:bg-zinc-900"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white">
                    <Users className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {grp.name}
                      </p>
                      <span className="shrink-0 text-[11px] text-zinc-400">
                        {formatRelativeTime(grp.last_at)}
                      </span>
                    </div>

                    <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {grp.last_body
                        ? `${grp.last_sender_name ?? "Mitglied"}: ${grp.last_body}`
                        : `${grp.member_count} Mitglieder · Noch keine Nachrichten`}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
