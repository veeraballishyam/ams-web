export function LoadingCards({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card p-5 animate-pulse">
          <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="mt-3 h-8 w-14 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="mt-3 h-2.5 w-24 rounded bg-slate-100 dark:bg-slate-800/60" />
        </div>
      ))}
    </div>
  );
}

export function LoadingTable({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card overflow-hidden animate-pulse">
      <div className="h-11 bg-slate-100 dark:bg-slate-800/70" />
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <div className="h-4 w-24 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 flex-1 rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-5 w-20 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-28 rounded bg-slate-100 dark:bg-slate-800/70 hidden sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
