import {
  PlusCircle,
  Edit3,
  UserPlus,
  CheckCheck,
  CornerDownLeft,
  ArrowLeftRight,
  Wrench,
  CheckCircle2,
  Trash2,
  Ban,
  SearchX,
  PackageCheck,
  History,
} from 'lucide-react';
import type { AssetEvent, AssetEventType } from '../../types/ams';
import { formatDateTime } from '../../utils/format';
import { ROLE_LABELS } from '../../utils/rules';
import { EmptyState } from '../ui/EmptyState';

const EVENT_META: Record<AssetEventType, { color: string; icon: typeof History }> = {
  REGISTERED: { color: 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300', icon: PlusCircle },
  UPDATED: { color: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', icon: Edit3 },
  ALLOCATED: { color: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300', icon: UserPlus },
  ACKNOWLEDGED: { color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300', icon: CheckCheck },
  RETURNED: { color: 'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300', icon: CornerDownLeft },
  TRANSFER_REQUESTED: { color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300', icon: ArrowLeftRight },
  TRANSFER_APPROVED: { color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300', icon: CheckCircle2 },
  TRANSFER_REJECTED: { color: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300', icon: Ban },
  MAINTENANCE_STARTED: { color: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300', icon: Wrench },
  MAINTENANCE_UPDATED: { color: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300', icon: Wrench },
  MAINTENANCE_COMPLETED: { color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300', icon: CheckCircle2 },
  DISPOSAL_REQUESTED: { color: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300', icon: Trash2 },
  DISPOSAL_APPROVED: { color: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200', icon: Trash2 },
  DISPOSAL_REJECTED: { color: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300', icon: Ban },
  MARKED_LOST: { color: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300', icon: SearchX },
  MARKED_FOUND: { color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300', icon: PackageCheck },
};

/**
 * Permanent chronological audit timeline (AM-12).
 * Strictly read-only — no edit or delete buttons.
 */
export function AssetHistoryTimeline({ events }: { events: AssetEvent[] }) {
  if (events.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No history events yet"
        description="Lifecycle events will appear here automatically as this asset is allocated, returned, repaired, transferred, or updated."
      />
    );
  }

  return (
    <ol className="relative space-y-5 border-l-2 border-slate-200 dark:border-slate-800 ml-4 pl-6">
      {events.map((evt) => {
        const meta = EVENT_META[evt.type] ?? {
          color: 'bg-slate-100 text-slate-600',
          icon: History,
        };
        const Icon = meta.icon;
        return (
          <li key={evt.id} className="relative">
            <span
              className={`absolute -left-[37px] top-0.5 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-white dark:ring-slate-900 ${meta.color}`}
              aria-hidden="true"
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900 dark:text-white">{evt.summary}</p>
                <time className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {formatDateTime(evt.timestamp)}
                </time>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {evt.details}
              </p>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                By <span className="font-semibold text-slate-700 dark:text-slate-200">{evt.actorName}</span>
                {' · '}
                <span>{ROLE_LABELS[evt.actorRole]}</span>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
