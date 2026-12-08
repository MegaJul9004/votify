export default function AppLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-busy="true">
      {/* Header placeholder */}
      <div className="space-y-2.5">
        <div className="h-5 w-32 rounded-full bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-8 w-64 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-4 w-80 max-w-full rounded-lg bg-zinc-200/80 dark:bg-zinc-800/80" />
      </div>

      {/* Card placeholders */}
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-zinc-800/80 dark:bg-zinc-900/60"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="h-4 w-28 rounded-md bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-4 w-16 rounded-full bg-zinc-200 dark:bg-zinc-800" />
            </div>
            <div className="mt-3 h-5 w-3/4 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
            <div className="mt-4 space-y-2">
              <div className="h-10 w-full rounded-xl bg-zinc-100 dark:bg-zinc-800/70" />
              <div className="h-10 w-full rounded-xl bg-zinc-100 dark:bg-zinc-800/70" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
