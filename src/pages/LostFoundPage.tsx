import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SearchX, PackageCheck, Plus } from 'lucide-react';
import { amsService } from '../api/amsService';
import type { AssetEnriched, AssetStatus, LostReport } from '../types/ams';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/format';
import { StatusBadge } from '../components/ui/StatusBadge';
import { LostFoundModal } from '../components/workflows/LostFoundModal';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';

type EnrichedLost = LostReport & {
  assetTag: string;
  assetModel: string;
  assetStatus: AssetStatus;
  markedLostByName: string;
  foundByName: string | null;
};

/** Coordinator-only Lost & Found console. */
export function LostFoundPage() {
  const { bumpRefresh } = useAuth();
  const toast = useToast();

  const [reports, setReports] = useState<EnrichedLost[]>([]);
  const [assets, setAssets] = useState<AssetEnriched[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [modalTarget, setModalTarget] = useState<{ mode: 'lost' | 'found'; asset: AssetEnriched } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [lost, all] = await Promise.all([
        amsService.listLostReports(),
        amsService.getAllAssetsUnpaginated(),
      ]);
      setReports(lost);
      setAssets(all);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markableAssets = assets.filter((a) => a.status !== 'Lost' && a.status !== 'Retired');

  const openMarkFound = (assetId: string) => {
    const asset = assets.find((a) => a.id === assetId);
    if (asset) setModalTarget({ mode: 'found', asset });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Lost &amp; Found
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Coordinator-only console. Marking an asset Lost requires a note and automatically closes any open allocation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPickerOpen((p) => !p)}
          disabled={markableAssets.length === 0}
          className="btn-danger !py-2 !text-xs"
        >
          <Plus className="h-4 w-4" />
          Mark Asset as Lost
        </button>
      </div>

      {pickerOpen && (
        <div className="card p-5 space-y-3 border-rose-200 dark:border-rose-500/30">
          <p className="text-xs font-bold text-slate-900 dark:text-white">
            Select an asset to report Lost (Retired assets excluded):
          </p>
          <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
            {markableAssets.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  setPickerOpen(false);
                  setModalTarget({ mode: 'lost', asset: a });
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-rose-400 px-3 py-1.5 text-left text-xs"
              >
                <span className="font-mono font-bold text-slate-900 dark:text-white">{a.assetTag}</span>
                <span className="block text-[10px] text-slate-500">{a.status} · {a.model}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <ErrorBanner error={error} onRetry={load} />

      {loading ? (
        <div className="card p-8 animate-pulse h-48" />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No lost asset reports"
          description="All company assets are currently accounted for."
        />
      ) : (
        <div className="space-y-4">
          {reports.map((rep) => (
            <div key={rep.id} className="card p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/assets/${rep.assetId}`}
                    className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    {rep.assetTag}
                  </Link>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {rep.assetModel}
                  </span>
                  <StatusBadge status={rep.assetStatus} size="xs" />
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  <strong>Incident note:</strong> {rep.lostNote}
                </p>
                {rep.closedAllocationId && (
                  <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                    Automatically closed open allocation ({rep.closedAllocationId}).
                  </p>
                )}
                <p className="text-[11px] text-slate-400">
                  Reported by {rep.markedLostByName} · {formatDateTime(rep.markedLostAt)}
                </p>
                {rep.foundAt && (
                  <div className="mt-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200">
                    <strong>Recovered as {rep.foundResultingStatus}</strong> by {rep.foundByName ?? 'Coordinator'} ·{' '}
                    {formatDateTime(rep.foundAt)}
                    {rep.foundNote ? ` — ${rep.foundNote}` : ''}
                  </div>
                )}
              </div>

              {!rep.foundAt && rep.assetStatus === 'Lost' && (
                <button
                  type="button"
                  onClick={() => openMarkFound(rep.assetId)}
                  className="btn-success !py-2 !text-xs shrink-0"
                >
                  <PackageCheck className="h-3.5 w-3.5" />
                  Mark as found
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <LostFoundModal
        open={Boolean(modalTarget)}
        mode={modalTarget?.mode ?? 'lost'}
        asset={modalTarget?.asset ?? null}
        onClose={() => setModalTarget(null)}
        onSuccess={() => {
          toast.success(
            modalTarget?.mode === 'found' ? 'Asset recovered' : 'Marked as Lost',
            'Lost & Found log and asset status updated.'
          );
          bumpRefresh();
          load();
        }}
      />
    </div>
  );
}
