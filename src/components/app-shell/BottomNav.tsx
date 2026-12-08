"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Flame,
  MessageCircle,
  MessageSquareHeart,
  MoreHorizontal,
  Newspaper,
  Plus,
  Shield,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface BottomNavProps {
  showCredits?: boolean;
  isAdmin?: boolean;
}

export function BottomNav({
  showCredits = false,
  isAdmin = false,
}: BottomNavProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  const moreActive =
    isActive("/social") ||
    isActive("/profile") ||
    isActive("/feedback") ||
    (showCredits && isActive("/credits")) ||
    (isAdmin && isActive("/admin"));

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      {moreOpen && (
        <div
          role="dialog"
          aria-label="Weitere Bereiche"
          className="fixed inset-x-4 bottom-20 z-50 rounded-2xl border border-zinc-200 bg-white p-3 shadow-xl md:hidden dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Mehr auf Votify
            </span>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              aria-label="Menü schließen"
              className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-col gap-1">
            <Link
              href="/social"
              onClick={() => setMoreOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive("/social")
                  ? "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300"
                  : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800",
              )}
            >
              <Users className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
              <span>Soziales & Freunde</span>
            </Link>
            <Link
              href="/profile"
              onClick={() => setMoreOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive("/profile")
                  ? "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300"
                  : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800",
              )}
            >
              <UserCog className="h-4.5 w-4.5 text-fuchsia-600 dark:text-fuchsia-400" />
              <span>Profil & Einstellungen</span>
            </Link>
            <Link
              href="/feedback"
              onClick={() => setMoreOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive("/feedback")
                  ? "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300"
                  : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800",
              )}
            >
              <MessageSquareHeart className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />
              <span>Feedback senden</span>
            </Link>
            {showCredits && (
              <Link
                href="/credits"
                onClick={() => setMoreOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive("/credits")
                    ? "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300"
                    : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800",
                )}
              >
                <Award className="h-4.5 w-4.5 text-fuchsia-600 dark:text-fuchsia-400" />
                <span>Credits & Lizenzen</span>
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMoreOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive("/admin")
                    ? "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                    : "text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/30",
                )}
              >
                <Shield className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400" />
                <span>Admin-Dashboard</span>
              </Link>
            )}
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-zinc-800/80 dark:bg-zinc-950/95"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
          <Link
            href="/"
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors",
              isActive("/")
                ? "text-violet-600 dark:text-violet-400"
                : "text-zinc-500 dark:text-zinc-400",
            )}
          >
            <Flame className="h-5 w-5" />
            <span>Start</span>
          </Link>

          <Link
            href="/news"
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors",
              isActive("/news")
                ? "text-violet-600 dark:text-violet-400"
                : "text-zinc-500 dark:text-zinc-400",
            )}
          >
            <Newspaper className="h-5 w-5" />
            <span>News</span>
          </Link>

          <div className="flex items-center justify-center">
            <Link
              href="/create"
              aria-label="Voting erstellen"
              className="flex h-12 w-12 -translate-y-2 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-500/30 transition-transform active:scale-95"
            >
              <Plus className="h-6 w-6" />
            </Link>
          </div>

          <Link
            href="/messages"
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors",
              isActive("/messages")
                ? "text-violet-600 dark:text-violet-400"
                : "text-zinc-500 dark:text-zinc-400",
            )}
          >
            <MessageCircle className="h-5 w-5" />
            <span>Chats</span>
          </Link>

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            aria-expanded={moreOpen}
            className={cn(
              "flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors cursor-pointer",
              moreOpen || moreActive
                ? "text-violet-600 dark:text-violet-400"
                : "text-zinc-500 dark:text-zinc-400",
            )}
          >
            <MoreHorizontal className="h-5 w-5" />
            <span>Mehr</span>
          </button>
        </div>
      </nav>
    </>
  );
}
