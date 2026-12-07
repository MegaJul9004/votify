import Link from "next/link";
import { LogIn } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getInitials, type UserSummary } from "./nav-items";

interface TopBarProps {
  user: UserSummary | null;
}

export function TopBar({ user }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200/80 bg-white/85 px-4 backdrop-blur-md md:hidden dark:border-zinc-800/80 dark:bg-zinc-950/85">
      <Logo size="sm" />

      <div className="flex items-center gap-2">
        <ThemeToggle />
        {user ? (
          <Link
            href="/profile"
            aria-label="Profil öffnen"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-xs font-semibold text-white shadow-sm"
          >
            {getInitials(user.displayName)}
          </Link>
        ) : (
          <Link
            href="/login"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 text-xs font-medium text-white shadow-sm"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Login</span>
          </Link>
        )}
      </div>
    </header>
  );
}
