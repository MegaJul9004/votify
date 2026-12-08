"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Flame,
  LogIn,
  MessageCircle,
  MessageSquareHeart,
  Newspaper,
  PlusCircle,
  Shield,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";
import {
  getInitials,
  NAV_ITEMS,
  type NavKey,
  type UserSummary,
} from "./nav-items";

const ICONS: Record<NavKey, LucideIcon> = {
  dashboard: Flame,
  news: Newspaper,
  create: PlusCircle,
  social: Users,
  messages: MessageCircle,
  feedback: MessageSquareHeart,
  credits: Award,
  profile: UserCog,
};

interface SidebarProps {
  user: UserSummary | null;
  showCredits?: boolean;
  isAdmin?: boolean;
}

export function Sidebar({
  user,
  showCredits = false,
  isAdmin = false,
}: SidebarProps) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-zinc-200/80 md:bg-white dark:md:border-zinc-800/80 dark:md:bg-zinc-950">
      <div className="sticky top-0 flex h-screen flex-col justify-between p-4">
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between px-2 pt-1">
            <Logo />
            <ThemeToggle />
          </div>

          <nav aria-label="Hauptnavigation" className="flex flex-col gap-1">
            {NAV_ITEMS.filter(
              (item) => !item.hidden || (item.key === "credits" && showCredits),
            ).map((item) => {
              const Icon = ICONS[item.key];
              const active = isActive(item.href);
              const isCreate = item.key === "create";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                    active
                      ? "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300"
                      : isCreate
                        ? "text-zinc-800 hover:bg-violet-50/70 hover:text-violet-700 dark:text-zinc-200 dark:hover:bg-violet-950/40 dark:hover:text-violet-300"
                        : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4.5 w-4.5 shrink-0 transition-colors",
                      active
                        ? "text-violet-600 dark:text-violet-400"
                        : isCreate
                          ? "text-fuchsia-600 dark:text-fuchsia-400"
                          : "text-zinc-400 group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-300",
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {isAdmin && (
              <Link
                href="/admin"
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                  isActive("/admin")
                    ? "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                    : "text-zinc-600 hover:bg-amber-50/70 hover:text-amber-800 dark:text-zinc-400 dark:hover:bg-amber-950/30 dark:hover:text-amber-300",
                )}
              >
                <Shield
                  className={cn(
                    "h-4.5 w-4.5 shrink-0 transition-colors",
                    isActive("/admin")
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-amber-500 group-hover:text-amber-600",
                  )}
                />
                <span>Admin</span>
              </Link>
            )}
          </nav>
        </div>

        <div className="border-t border-zinc-200/80 pt-4 dark:border-zinc-800/80">
          {user ? (
            <Link
              href="/profile"
              className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-xs font-semibold text-white">
                {getInitials(user.displayName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {user.displayName}
                </p>
                <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                  @{user.username}
                </p>
              </div>
            </Link>
          ) : (
            <Link
              href="/login"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-2.5 text-sm font-medium text-white shadow-sm shadow-violet-500/25 transition hover:from-violet-500 hover:to-fuchsia-500"
            >
              <LogIn className="h-4 w-4" />
              <span>Anmelden</span>
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}
