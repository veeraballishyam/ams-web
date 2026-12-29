import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  CheckCircle2,
  UserCheck,
  Wrench,
  Archive,
  SearchX,
  MapPin,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  RefreshCw,
} from 'lucide-react';
import { amsService } from '../api/amsService';
import { ASSET_STATUSES, type AssetStatus, type DashboardSummary } from '../types/ams';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/format';
import { LoadingCards } from '../components/ui/LoadingSkeleton';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { StatusBadge } from '../components/ui/StatusBadge';

const STATUS_META: Record<
  AssetStatus,
  { color: string; bg: string; icon: typeof CheckCircle2; hex: string }
> = {
  Available: {
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-500/15',
    icon: CheckCircle2,
    hex: '#10b981',
  },
  Allocated: {
    color: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-500/15',
    icon: UserCheck,
    hex: '#3b82f6',
  },
  'Under Maintenance': {
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-500/15',
    icon: Wrench,
    hex: '#f59e0b',
  },
  Retired: {
    color: 'text-slate-600 dark:text-slate-300',
    bg: 'bg-slate-100 dark:bg-slate-700/50',
    icon: Archive,
    hex: '#94a3b8',
  },
  Lost: {
    color: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-50 dark:bg-rose-500/15',
    icon: SearchX,
    hex: '#f43f5e',
  },
};

export function DashboardPage() {
  const { user, refreshKey } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await amsService.getDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const statusChartData = summary
    ? ASSET_STATUSES.map((s) => ({
        name: s,
        value: summary.byStatus[s],
        color: STATUS_META[s].hex,
      }))
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Inventory Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Welcome back, {user?.name}. Click any status or location count to open the filtered asset list.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {summary && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${
                summary.reconciled
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300'
              }`}
              title="Sum of all five status counts matches total assets"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {summary.reconciled
                ? `Reconciled: ${summary.sumOfStatusCounts} / ${summary.totalAssets} assets`
                : 'Count mismatch detected'}
            </span>
          )}
          <button type="button" onClick={load} className="btn-secondary !py-2 !px-3 !text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <ErrorBanner error={error} onRetry={load} />

      {loading && !summary ? (
        <LoadingCards count={5} />
      ) : summary ? (
        <>
          {/* ALL 5 statuses ALWAYS shown (even when count is 0) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {ASSET_STATUSES.map((status) => {
              const meta = STATUS_META[status];
              const Icon = meta.icon;
              const count = summary.byStatus[status];
              const pct = summary.totalAssets
                ? Math.round((count / summary.totalAssets) * 100)
                : 0;

              return (
                <Link
                  key={status}
                  to={`/assets?status=${encodeURIComponent(status)}`}
                  className="card-hover p-5 group flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${meta.bg} ${meta.color}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-brand-500 transition-colors" />
                  </div>
                  <div className="mt-4">
                    <p className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
                      {count}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">{status}</span>
                      <span className="text-slate-400 tabular-nums">{pct}%</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Operational quick alerts row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              to={user?.role === 'APPROVER' || user?.role === 'COORDINATOR' ? '/approvals' : '/assets'}
              className="card-hover p-4 flex items-center gap-4"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                <Clock className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Pending Approvals</p>
                <p className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {summary.pendingApprovalsCount}
                </p>
                <p className="text-[11px] text-slate-400">
                  {summary.pendingTransfersCount} transfer · {summary.pendingDisposalsCount} disposal
                </p>
              </div>
            </Link>

            <Link
              to={user?.role === 'COORDINATOR' ? '/allocations' : '/assets?status=Allocated'}
              className="card-hover p-4 flex items-center gap-4"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Overdue Returns</p>
                <p className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {summary.overdueAllocationsCount}
                </p>
                <p className="text-[11px] text-slate-400">Past expected return date</p>
              </div>
            </Link>

            <Link
              to={user?.role === 'COORDINATOR' ? '/allocations' : '/assets?status=Allocated'}
              className="card-hover p-4 flex items-center gap-4"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
                <Boxes className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Waiting for Ack</p>
                <p className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {summary.awaitingAckCount}
                </p>
                <p className="text-[11px] text-slate-400">Pending employee confirmation</p>
              </div>
            </Link>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="card p-6 lg:col-span-7">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Assets by Location</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Total vs. Available inventory per office
                  </p>
                </div>
                <MapPin className="h-4 w-4 text-slate-400" />
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.byLocation} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="locationName" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(15,23,42,0.92)',
                        border: 'none',
                        borderRadius: 12,
                        color: '#fff',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" name="Total Assets" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="availableCount" name="Available" fill="#10b981" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-6 lg:col-span-5 flex flex-col">
              <div className="mb-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Status Distribution</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Total inventory: {summary.totalAssets} items
                </p>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusChartData.filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {statusChartData
                        .filter((d) => d.value > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(15,23,42,0.92)',
                        border: 'none',
                        borderRadius: 12,
                        color: '#fff',
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-2">
                {ASSET_STATUSES.map((s) => (
                  <Link
                    key={s}
                    to={`/assets?status=${encodeURIComponent(s)}`}
                    className="flex items-center justify-between rounded-lg px-2 py-1 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <StatusBadge status={s} size="xs" />
                    <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                      {summary.byStatus[s]}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Location table + Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="card p-6 lg:col-span-5">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                Counts by Location
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.byLocation.map((loc) => (
                  <Link
                    key={loc.locationId}
                    to={`/assets?locationId=${encodeURIComponent(loc.locationId)}`}
                    className="flex items-center justify-between py-3 px-2 -mx-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MapPin className="h-4 w-4 text-slate-400 group-hover:text-brand-500 shrink-0" />
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                        {loc.locationName}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                        {loc.availableCount} avail
                      </span>
                      <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-bold text-slate-900 dark:text-white tabular-nums">
                        {loc.count}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="card p-6 lg:col-span-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Recent Audit Activity
                </h2>
                <Link to="/assets" className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline">
                  View all assets →
                </Link>
              </div>
              <div className="space-y-3">
                {summary.recentEvents.map((evt) => (
                  <Link
                    key={evt.id}
                    to={`/assets/${evt.assetId}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/30 p-3 hover:border-brand-300 dark:hover:border-brand-500/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        <span className="font-mono text-brand-600 dark:text-brand-400 mr-1.5">
                          {evt.assetTag}
                        </span>
                        {evt.summary}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {evt.actorName} · {evt.details}
                      </p>
                    </div>
                    <time className="text-[10px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                      {formatDateTime(evt.timestamp)}
                    </time>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
