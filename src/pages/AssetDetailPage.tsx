import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  MapPin,
  Calendar,
  Tag,
  User,
  ShieldCheck,
  Wrench,
  Clock,
  Hash,
} from 'lucide-react';
import { amsService } from '../api/amsService';
import type {
  AssetEnriched,
  AssetEvent,
  EmployeeProfile,
  Location,
  MaintenanceRecord,
} from '../types/ams';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { canRegisterOrEditAssets } from '../utils/rules';
import { formatCurrency, formatDate } from '../utils/format';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ConditionBadge } from '../components/ui/ConditionBadge';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { AssetActionButtons, type LifecycleAction } from '../components/assets/AssetActionButtons';
import { AssetQrSticker } from '../components/assets/AssetQrSticker';
import { AssetHistoryTimeline } from '../components/assets/AssetHistoryTimeline';
import { AllocateModal } from '../components/workflows/AllocateModal';
import { ReturnModal } from '../components/workflows/ReturnModal';
import { TransferModal } from '../components/workflows/TransferModal';
import { MaintenanceModal } from '../components/workflows/MaintenanceModal';
import { DisposalModal } from '../components/workflows/DisposalModal';
import { LostFoundModal } from '../components/workflows/LostFoundModal';

export function AssetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, refreshKey, bumpRefresh } = useAuth();
  const toast = useToast();

  const [asset, setAsset] = useState<AssetEnriched | null>(null);
  const [history, setHistory] = useState<AssetEvent[]>([]);
  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [activeMaintenance, setActiveMaintenance] = useState<MaintenanceRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [activeModal, setActiveModal] = useState<LifecycleAction | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [ast, hist, emps, locs, mntList] = await Promise.all([
        amsService.getAssetById(id),
        amsService.getAssetHistory(id),
        amsService.getEmployees(),
        amsService.getLocations(),
        amsService.listMaintenance(),
      ]);
      setAsset(ast);
      setHistory(hist);
      setEmployees(emps);
      setLocations(locs);
      const openMnt = mntList.find((m) => m.assetId === id && !m.completed) ?? null;
      setActiveMaintenance(openMnt);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleWorkflowSuccess = (label: string) => {
    toast.success(label, 'Asset status and audit history have been updated.');
    bumpRefresh();
    load();
  };

  if (loading && !asset) {
    return (
      <div className="space-y-4">
        <div className="card p-8 animate-pulse h-44" />
        <div className="card p-8 animate-pulse h-64" />
      </div>
    );
  }

  if (error && !asset) {
    return (
      <div className="space-y-4">
        <Link to="/assets" className="btn-secondary !py-2 !text-xs">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to assets
        </Link>
        <ErrorBanner error={error} onRetry={load} />
      </div>
    );
  }

  if (!asset || !user) return null;

  const warrantyActive = asset.warrantyEndDate >= new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="no-print flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link to="/assets" className="btn-secondary !p-2 mt-0.5" aria-label="Back to assets">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-bold text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-500/15 px-2.5 py-0.5 rounded-lg">
                {asset.assetTag}
              </span>
              <StatusBadge status={asset.status} size="md" />
              <ConditionBadge condition={asset.condition} />
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {asset.make} {asset.model}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {asset.categoryName} · Serial <span className="font-mono">{asset.serialNumber}</span>
            </p>
          </div>
        </div>

        {/* Admin-only Edit button */}
        {canRegisterOrEditAssets(user.role) && (
          <Link to={`/assets/${asset.id}/edit`} className="btn-secondary !py-2 !text-xs">
            <Edit3 className="h-3.5 w-3.5" />
            Edit asset
          </Link>
        )}
      </div>

      <ErrorBanner error={error} onRetry={load} />

      {/* Shyam's Lifecycle Action Buttons slot (hidden for Admin & Approver & Retired assets) */}
      {(user.role === 'COORDINATOR' || asset.pendingRequest) && (
        <div className="no-print card p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
            Lifecycle Actions
          </p>
          {asset.status === 'Retired' ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              This asset is permanently <strong>Retired</strong>. No further lifecycle actions are available.
            </p>
          ) : (
            <AssetActionButtons
              asset={asset}
              role={user.role}
              onAction={(act) => setActiveModal(act)}
            />
          )}
        </div>
      )}

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {/* Core metadata card */}
          <div className="no-print card p-6">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
              Asset Specifications &amp; Custody
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="flex items-start gap-3">
                <Tag className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Asset Tag</dt>
                  <dd className="font-mono font-bold text-slate-900 dark:text-white">{asset.assetTag}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Hash className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Serial Number</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-white">{asset.serialNumber}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Current Location</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{asset.locationName}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <User className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Current Custodian</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {asset.custodianName ? (
                      <>
                        {asset.custodianName}
                        <span className="block text-xs font-normal text-slate-500">{asset.custodianEmail}</span>
                      </>
                    ) : (
                      <span className="text-slate-400 font-normal">Unassigned</span>
                    )}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Purchase Date</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{formatDate(asset.purchaseDate)}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className={`h-4 w-4 mt-0.5 ${warrantyActive ? 'text-emerald-500' : 'text-rose-500'}`} />
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Warranty End Date</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {formatDate(asset.warrantyEndDate)}{' '}
                    <span className={`text-[11px] font-medium ${warrantyActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      ({warrantyActive ? 'Active' : 'Expired'})
                    </span>
                  </dd>
                </div>
              </div>
            </dl>

            {asset.notes && (
              <div className="mt-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 p-3.5 text-xs text-slate-600 dark:text-slate-300">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Notes</p>
                {asset.notes}
              </div>
            )}
          </div>

          {/* Active maintenance notice */}
          {activeMaintenance && (
            <div className="no-print card p-5 border-amber-200 dark:border-amber-500/30 bg-amber-50/40 dark:bg-amber-500/5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                  <Wrench className="h-4 w-4" />
                </div>
                <div className="flex-1 text-xs space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white">Open Maintenance Ticket</p>
                  <p className="text-slate-700 dark:text-slate-300">{activeMaintenance.issueDescription}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Service date: {formatDate(activeMaintenance.serviceDate)}
                    {activeMaintenance.vendorRef ? ` · Ref: ${activeMaintenance.vendorRef}` : ''}
                    {activeMaintenance.cost !== null && activeMaintenance.cost !== undefined
                      ? ` · Cost: ${formatCurrency(activeMaintenance.cost)}`
                      : ''}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Chronological permanent asset history (Suhas AM-12) */}
          <div className="no-print card p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Asset History &amp; Audit Trail
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chronological oldest → newest · Permanent record (cannot be edited or deleted)
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <Clock className="h-3 w-3" />
                {history.length} events
              </span>
            </div>
            <AssetHistoryTimeline events={history} />
          </div>
        </div>

        {/* Right rail: Printable QR Sticker */}
        <div className="lg:col-span-4 space-y-6">
          <AssetQrSticker asset={asset} />
        </div>
      </div>

      {/* Shyam's workflow modals */}
      <AllocateModal
        open={activeModal === 'allocate'}
        onClose={() => setActiveModal(null)}
        asset={asset}
        employees={employees}
        onSuccess={() => handleWorkflowSuccess('Asset allocated')}
        onConflictRefresh={load}
      />
      <ReturnModal
        open={activeModal === 'return'}
        onClose={() => setActiveModal(null)}
        asset={asset}
        onSuccess={() => handleWorkflowSuccess('Asset returned')}
      />
      <TransferModal
        open={activeModal === 'transfer'}
        onClose={() => setActiveModal(null)}
        asset={asset}
        locations={locations}
        onSuccess={() => handleWorkflowSuccess('Transfer request submitted')}
      />
      <MaintenanceModal
        open={activeModal === 'repair' || activeModal === 'completeRepair'}
        mode={activeModal === 'completeRepair' ? 'complete' : 'send'}
        asset={asset}
        activeRecord={activeMaintenance}
        onClose={() => setActiveModal(null)}
        onSuccess={() =>
          handleWorkflowSuccess(
            activeModal === 'completeRepair' ? 'Repair completed' : 'Sent for repair'
          )
        }
      />
      <DisposalModal
        open={activeModal === 'disposal'}
        onClose={() => setActiveModal(null)}
        asset={asset}
        onSuccess={() => handleWorkflowSuccess('Disposal request submitted')}
      />
      <LostFoundModal
        open={activeModal === 'lost' || activeModal === 'found'}
        mode={activeModal === 'found' ? 'found' : 'lost'}
        asset={asset}
        onClose={() => setActiveModal(null)}
        onSuccess={() =>
          handleWorkflowSuccess(
            activeModal === 'found' ? 'Asset marked as found' : 'Asset marked as Lost'
          )
        }
      />
    </div>
  );
}
