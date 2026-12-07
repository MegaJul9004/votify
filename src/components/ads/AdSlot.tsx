import Link from "next/link";
import { Sparkles } from "lucide-react";

export function AdSlot() {
  return (
    <aside
      aria-label="Unterstützer-Anzeige"
      className="flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/80 px-4 py-4 text-center dark:border-zinc-700/80 dark:bg-zinc-900/50"
    >
      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-200/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
        <Sparkles className="h-3 w-3 text-fuchsia-500" />
        Anzeige
      </span>
      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
        Danke, dass du Votify unterstützt 💜
      </p>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Platzhalter für unaufdringliche Sponsoren-Banner ·{" "}
        <Link
          href="/profile"
          className="underline hover:text-violet-600 dark:hover:text-violet-400"
        >
          Einstellungen
        </Link>
      </p>
    </aside>
  );
}
