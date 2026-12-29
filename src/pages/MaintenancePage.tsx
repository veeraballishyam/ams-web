import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, CheckCircle2, Trash2, Plus, AlertTriangle } from 'lucide-react';
import { amsService } from '../api/amsService';
import type { AssetCondition, AssetEnriched, AssetStatus, MaintenanceRecord } from '../types/ams';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate } from '../utils/format';
import { ConditionBadge } from '../components/ui/ConditionBadge';
import { MaintenanceModal } from '../components/workflows/MaintenanceModal';
import { DisposalModal } from '../components/workflows/DisposalModal';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';

type EnrichedMnt = MaintenanceRecord & {
  assetTag: string;
  assetModel: string;
  assetStatus: AssetStatus;
  assetCondition: AssetCondition;
  hasPendingDisposal: boolean;
};

export function MaintenancePage() {
  const { user, bumpRefresh } = useAuth();
  const toast = useToast();

  const [records, setRecords] = useState<EnrichedMnt[]>([]);
  const [assets, setAssets] = useState<AssetEnriched[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [sendPickerOpen, setSendPickerOpen] = useState(false);
  const [mntTarget, setMntTarget] = useState<{
    mode: 'send' | 'complete';
    asset: AssetEnriched;
    record?: MaintenanceRecord;
  } | null>(null);
  const [disposalTarget, setDisposalTarget] = useState<AssetEnriched | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [mnt, all] = await Promise.all([
        amsService.listMaintenance(),
        amsService.getAllAssetsUnpaginated(),
      ]);
      setRecords(mnt);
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

  const openRecords = records.filter((r) => !r.completed);
  const completedRecords = records.filter((r) => r.completed);
  const availableAssets = assets.filter((a) => a.status === 'Available');

  const openSendFor = (assetId: string) => {
    const asset = assets.find((a) => a.id === assetId);
    if (asset) {
      setSendPickerOpen(false);
      setMntTarget({ mode: 'send', asset });
    }
  };

  const openCompleteFor = (rec: EnrichedMnt) => {
    const asset = assets.find((a) => a.id === rec.assetId);
    if (asset) setMntTarget({ mode: 'complete', asset, record: rec });
  };

  const openDisposalFor = (assetId: string) => {
    const asset = assets.find((a) => a.id === assetId);
    if (asset) setDisposalTarget(asset);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Maintenance &amp; Repairs
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Assets under maintenance cannot be allocated. Completing a repair moves them back to Available.
          </p>
        </div>

        {user?.role === 'COORDINATOR' && (
          <button
            type="button"
            onClick={() => setSendPickerOpen((o) => !o)}
            disabled={availableAssets.length === 0}
            className="btn-warning !py-2 !text-xs"
          >
            <Plus className="h-4 w-4" />
            Send Asset for Repair
          </button>
        )}
      </div>

      {sendPickerOpen && (
        <div className="card p-5 space-y-3 border-amber-200 dark:border-amber-500/30">
          <p className="text-xs font-bold text-slate-900 dark:text-white">
            Choose an Available asset to send for repair:
          </p>
          <div className="flex flex-wrap gap-2">
            {availableAssets.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => openSendFor(a.id)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-amber-400 px-3 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white"
              >
                {a.assetTag} <span className="font-sans font-normal text-slate-500">· {a.model}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <ErrorBanner error={error} onRetry={load} />

      {/* Active Repairs */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Open Repairs ({openRecords.length})
        </h2>
        {loading ? (
          <div className="card p-8 animate-pulse h-40" />
        ) : openRecords.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title="No open repair tickets"
            description="Assets returned as Damaged or Beyond Repair, or sent for service, appear here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {openRecords.map((rec) => {
              const isBeyondRepair = rec.assetCondition === 'Beyond Repair';
              return (
                <div
                  key={rec.id}
                  className={`card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    isBeyondRepair ? 'border-rose-200 dark:border-rose-500/30 bg-rose-50/30 dark:bg-rose-500/5' : ''
                  }`}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/assets/${rec.assetId}`} className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline">
                        {rec.assetTag}
                      </Link>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{rec.assetModel}</span>
                      <ConditionBadge condition={rec.assetCondition} />
                      {isBeyondRepair && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 px-2 py-0.5 text-[10px] font-bold">
                          <AlertTriangle className="h-3 w-3" />
                          Awaiting disposal
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-100">{rec.issueDescription}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Service date: {formatDate(rec.serviceDate)}
                      {rec.vendorRef ? ` · Vendor ref: ${rec.vendorRef}` : ' · Vendor ref: —'}
                      {rec.cost !== null && rec.cost !== undefined ? ` · Cost: ${formatCurrency(rec.cost)}` : ' · Cost: —'}
                    </p>
                  </div>

                  {user?.role === 'COORDINATOR' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isBeyondRepair && rec.assetStatus === 'Under Maintenance' && (
                        <button
                          type="button"
                          onClick={() => openCompleteFor(rec)}
                          className="btn-success !py-2 !text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Complete repair
                        </button>
                      )}
                      {rec.hasPendingDisposal ? (
                        <span className="rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 px-3 py-1.5 text-[11px] font-semibold">
                          Disposal pending approval
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openDisposalFor(rec.assetId)}
                          className="btn-secondary !py-2 !text-xs !text-rose-600 dark:!text-rose-400 !border-rose-200 dark:!border-rose-500/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Request disposal
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Completed Repairs History */}
      {completedRecords.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Completed Maintenance ({completedRecords.length})
          </h2>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Asset</th>
                    <th className="px-5 py-3">Issue / Resolution</th>
                    <th className="px-5 py-3">Vendor Ref</th>
                    <th className="px-5 py-3">Cost</th>
                    <th className="px-5 py-3">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {completedRecords.map((rec) => (
                    <tr key={rec.id}>
                      <td className="px-5 py-3 font-mono font-bold text-brand-600 dark:text-brand-400">
                        <Link to={`/assets/${rec.assetId}`} className="hover:underline">{rec.assetTag}</Link>
                      </td>
                      <td className="px-5 py-3 text-slate-700 dark:text-slate-200">
                        <p>{rec.issueDescription}</p>
                        {rec.resolutionNotes && <p className="text-slate-400 mt-0.5">{rec.resolutionNotes}</p>}
                      </td>
                      <td className="px-5 py-3 text-slate-500">{rec.vendorRef ?? '—'}</td>
                      <td className="px-5 py-3 text-slate-700 dark:text-slate-200">{formatCurrency(rec.cost)}</td>
                      <td className="px-5 py-3 text-slate-500">{formatDate(rec.completedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <MaintenanceModal
        open={Boolean(mntTarget)}
        mode={mntTarget?.mode ?? 'send'}
        asset={mntTarget?.asset ?? null}
        activeRecord={mntTarget?.record ?? null}
        onClose={() => setMntTarget(null)}
        onSuccess={() => {
          toast.success(
            mntTarget?.mode === 'complete' ? 'Repair completed' : 'Sent for repair',
            'Maintenance log and asset status updated.'
          );
          bumpRefresh();
          load();
        }}
      />

      <DisposalModal
        open={Boolean(disposalTarget)}
        asset={disposalTarget}
        onClose={() => setDisposalTarget(null)}
        onSuccess={() => {
          toast.success('Disposal requested', 'Waiting for Approver review.');
          bumpRefresh();
          load();
        }}
      />
    </div>
  );
}
