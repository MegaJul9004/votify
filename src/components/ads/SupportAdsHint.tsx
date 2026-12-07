"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HeartHandshake, X } from "lucide-react";

const STORAGE_KEY = "votify-ads-hint-dismissed";

export function SupportAdsHint() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) !== "1") {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200/80 bg-violet-50/70 px-4 py-3 text-xs sm:text-sm dark:border-violet-800/50 dark:bg-violet-950/30">
      <div className="flex items-center gap-2.5 text-zinc-700 dark:text-zinc-300">
        <HeartHandshake className="h-4.5 w-4.5 shrink-0 text-fuchsia-600 dark:text-fuchsia-400" />
        <p>
          Unterstütze Votify freiwillig:{" "}
          <Link
            href="/profile"
            className="font-semibold text-violet-700 underline decoration-violet-400 underline-offset-2 hover:text-violet-600 dark:text-violet-300"
          >
            unaufdringliche Werbung in den Einstellungen aktivieren
          </Link>
          .
        </p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Hinweis ausblenden"
        className="shrink-0 rounded-lg p-1 text-zinc-400 transition hover:bg-violet-100 hover:text-zinc-700 dark:hover:bg-violet-900/50 dark:hover:text-zinc-200 cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
