import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, Trash2, Clock, CheckCircle2, Ban, Info } from 'lucide-react';
import { amsService } from '../api/amsService';
import type { ApprovalRequest, AssetEnriched, AssetStatus, Location } from '../types/ams';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/format';
import { TransferModal } from '../components/workflows/TransferModal';
import { DisposalModal } from '../components/workflows/DisposalModal';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';

type EnrichedReq = ApprovalRequest & {
  assetTag: string;
  assetModel: string;
  assetStatus: AssetStatus;
  requestedByName: string;
  approverName: string | null;
  sourceLocationName?: string;
  destinationLocationName?: string;
};

export function TransfersPage() {
  const { user, bumpRefresh } = useAuth();
  const toast = useToast();

  const [requests, setRequests] = useState<EnrichedReq[]>([]);
  const [assets, setAssets] = useState<AssetEnriched[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [selectedTransferAsset, setSelectedTransferAsset] = useState<AssetEnriched | null>(null);
  const [selectedDisposalAsset, setSelectedDisposalAsset] = useState<AssetEnriched | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqs, allAssets, locs] = await Promise.all([
        amsService.listRequests(),
        amsService.getAllAssetsUnpaginated(),
        amsService.getLocations(),
      ]);
      setRequests(reqs);
      setAssets(allAssets);
      setLocations(locs);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const transferableAssets = assets.filter((a) => a.status === 'Available' && !a.pendingRequest);
  const disposableAssets = assets.filter(
    (a) => (a.status === 'Available' || a.status === 'Under Maintenance') && !a.pendingRequest
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Transfers &amp; Disposals
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Request location moves for Available assets or retire Available / Under Maintenance items. All requests require Approver sign-off.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-500/10 p-3.5 flex items-start gap-2.5 text-xs text-sky-900 dark:text-sky-200">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Business rule reminder:</strong> Only <strong>Available</strong> assets can be transferred between locations. Giving an asset to another employee is a <strong>Return</strong> followed by a new <strong>Allocation</strong>. Assets with an open <strong>Pending</strong> request are hidden from both pickers.
        </span>
      </div>

      <ErrorBanner error={error} onRetry={load} />

      {/* Coordinator Quick Request Cards */}
      {user?.role === 'COORDINATOR' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                New Transfer Request ({transferableAssets.length} eligible)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select an Available asset without a Pending request to move it to another location.
            </p>
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pt-1">
              {transferableAssets.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedTransferAsset(a)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 px-3 py-1.5 text-left transition-colors"
                >
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{a.assetTag}</span>
                  <span className="block text-[10px] text-slate-500">{a.locationName}</span>
                </button>
              ))}
              {transferableAssets.length === 0 && (
                <p className="text-xs text-slate-400">No eligible Available assets right now.</p>
              )}
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                New Disposal Request ({disposableAssets.length} eligible)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Only Available or Under Maintenance assets can be requested for retirement.
            </p>
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pt-1">
              {disposableAssets.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedDisposalAsset(a)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 px-3 py-1.5 text-left transition-colors"
                >
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{a.assetTag}</span>
                  <span className="block text-[10px] text-slate-500">{a.status} · {a.condition}</span>
                </button>
              ))}
              {disposableAssets.length === 0 && (
                <p className="text-xs text-slate-400">No eligible assets right now.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Submitted Requests & Approver Comments */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">All Requests &amp; Decisions</h2>
        {loading ? (
          <div className="card p-8 animate-pulse h-48" />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title="No transfer or disposal requests yet"
            description="Submitted requests and approver comments will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {requests.map((r) => (
              <div key={r.id} className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      r.type === 'TRANSFER'
                        ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                    }`}>
                      {r.type}
                    </span>
                    <Link to={`/assets/${r.assetId}`} className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline">
                      {r.assetTag}
                    </Link>
                    <span className="text-xs text-slate-500">{r.assetModel}</span>
                  </div>

                  {r.type === 'TRANSFER' ? (
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {r.sourceLocationName} → {r.destinationLocationName}
                    </p>
                  ) : (
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Retire asset permanently
                    </p>
                  )}

                  {r.reason && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">Reason: {r.reason}</p>
                  )}

                  {r.approverComment && (
                    <div className="mt-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700 px-3 py-2 text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        Approver comment ({r.approverName ?? 'Approver'}):{' '}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">{r.approverComment}</span>
                    </div>
                  )}

                  <p className="text-[11px] text-slate-400">
                    Requested by {r.requestedByName} · {formatDateTime(r.requestedAt)}
                  </p>
                </div>

                <div className="shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      r.status === 'Pending'
                        ? 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25 dark:bg-amber-500/15 dark:text-amber-300'
                        : r.status === 'Approved'
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300'
                    }`}
                  >
                    {r.status === 'Pending' && <Clock className="h-3.5 w-3.5" />}
                    {r.status === 'Approved' && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {r.status === 'Rejected' && <Ban className="h-3.5 w-3.5" />}
                    {r.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <TransferModal
        open={Boolean(selectedTransferAsset)}
        onClose={() => setSelectedTransferAsset(null)}
        asset={selectedTransferAsset}
        locations={locations}
        onSuccess={() => {
          toast.success('Transfer requested', 'Waiting for Approver review.');
          bumpRefresh();
          load();
        }}
      />

      <DisposalModal
        open={Boolean(selectedDisposalAsset)}
        onClose={() => setSelectedDisposalAsset(null)}
        asset={selectedDisposalAsset}
        onSuccess={() => {
          toast.success('Disposal requested', 'Waiting for Approver review.');
          bumpRefresh();
          load();
        }}
      />
    </div>
  );
}
