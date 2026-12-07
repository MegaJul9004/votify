"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Users } from "lucide-react";
import type { PollOption } from "@/types/database";
import { getOptionColor } from "@/lib/poll-utils";
import { getInitials } from "@/components/app-shell/nav-items";
import { cn } from "@/lib/utils";

export interface VoterEntry {
  option_id: string;
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

interface VoterListProps {
  options: PollOption[];
  voters: VoterEntry[];
  currentUserId: string | null;
}

export function VoterList({
  options,
  voters,
  currentUserId,
}: VoterListProps) {
  const [open, setOpen] = useState(false);

  const sortedOptions = [...options].sort((a, b) => a.position - b.position);

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900/70">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50 rounded-2xl cursor-pointer dark:text-zinc-100 dark:hover:bg-zinc-800/60"
      >
        <span className="inline-flex items-center gap-2">
          <Users className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <span>Wer hat wie abgestimmt?</span>
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            {voters.length}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-zinc-500 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div className="space-y-4 border-t border-zinc-200/80 px-4 py-4 dark:border-zinc-800">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Anonyme Stimmen werden nicht angezeigt. Klicke auf einen Namen, um
            eine Direktnachricht zu starten.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            {sortedOptions.map((opt, idx) => {
              const color = getOptionColor(idx);
              const optVoters = voters.filter((v) => v.option_id === opt.id);

              return (
                <div
                  key={opt.id}
                  className="rounded-xl border border-zinc-200/70 bg-zinc-50/60 p-3 dark:border-zinc-800 dark:bg-zinc-950/50"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {opt.label}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-zinc-500 tabular-nums">
                      {optVoters.length}
                    </span>
                  </div>

                  {optVoters.length === 0 ? (
                    <p className="text-xs text-zinc-400 dark:text-zinc-500">
                      Keine öffentlichen Stimmen
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {optVoters.map((v) => {
                        const label = v.display_name?.trim() || v.username;
                        const isSelf = currentUserId === v.user_id;

                        return (
                          <li key={v.user_id} className="flex items-center gap-2">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-[10px] font-semibold text-white">
                              {getInitials(label)}
                            </span>
                            {isSelf || !currentUserId ? (
                              <span className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200">
                                {label}{" "}
                                <span className="text-zinc-400">
                                  @{v.username}
                                </span>
                              </span>
                            ) : (
                              <Link
                                href={`/messages/${v.user_id}`}
                                className="truncate text-xs font-medium text-zinc-800 hover:text-violet-600 hover:underline dark:text-zinc-200 dark:hover:text-violet-400"
                              >
                                {label}{" "}
                                <span className="text-zinc-400">
                                  @{v.username}
                                </span>
                              </Link>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
