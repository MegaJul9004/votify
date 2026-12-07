import { AlertTriangle } from "lucide-react";

export function SupabaseBanner() {
  return (
    <div
      role="status"
      className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <div>
        <p className="font-medium">
          Supabase nicht konfiguriert – siehe{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold dark:bg-amber-900/60">
            README.md
          </code>
        </p>
        <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300/90">
          Hinterlege <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> und{" "}
          <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
          <code className="font-mono">.env.local</code>, um Anmeldung, Datenbank und
          Einstellungen zu aktivieren.
        </p>
      </div>
    </div>
  );
}
