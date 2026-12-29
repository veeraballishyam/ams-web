import type { AssetStatus } from '../../types/ams';

const STYLES: Record<AssetStatus, { bg: string; dot: string; text: string; ring: string }> = {
  Available: {
    bg: 'bg-emerald-50 dark:bg-emerald-500/15',
    dot: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-300',
    ring: 'ring-emerald-600/20 dark:ring-emerald-400/25',
  },
  Allocated: {
    bg: 'bg-blue-50 dark:bg-blue-500/15',
    dot: 'bg-blue-500',
    text: 'text-blue-700 dark:text-blue-300',
    ring: 'ring-blue-600/20 dark:ring-blue-400/25',
  },
  'Under Maintenance': {
    bg: 'bg-amber-50 dark:bg-amber-500/15',
    dot: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-300',
    ring: 'ring-amber-600/25 dark:ring-amber-400/25',
  },
  Retired: {
    bg: 'bg-slate-100 dark:bg-slate-700/40',
    dot: 'bg-slate-400',
    text: 'text-slate-600 dark:text-slate-300',
    ring: 'ring-slate-500/20 dark:ring-slate-400/20',
  },
  Lost: {
    bg: 'bg-rose-50 dark:bg-rose-500/15',
    dot: 'bg-rose-500',
    text: 'text-rose-700 dark:text-rose-300',
    ring: 'ring-rose-600/20 dark:ring-rose-400/25',
  },
};

export function StatusBadge({ status, size = 'sm' }: { status: AssetStatus; size?: 'xs' | 'sm' | 'md' }) {
  const s = STYLES[status] ?? STYLES.Available;
  const sizeClass =
    size === 'xs'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : size === 'md'
      ? 'px-3 py-1 text-xs gap-2'
      : 'px-2.5 py-1 text-xs gap-1.5';

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold ring-1 ring-inset whitespace-nowrap ${s.bg} ${s.text} ${s.ring} ${sizeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      {status}
    </span>
  );
}
