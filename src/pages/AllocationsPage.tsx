import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserPlus,
  Clock,
  CheckCheck,
  AlertTriangle,
  CornerDownLeft,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { amsService } from '../api/amsService';
import type { Allocation, AssetEnriched, AssetStatus, EmployeeProfile } from '../types/ams';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { daysOverdue, formatDate, formatDateTime } from '../utils/format';
import { AllocateModal } from '../components/workflows/AllocateModal';
import { ReturnModal } from '../components/workflows/ReturnModal';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingTable } from '../components/ui/LoadingSkeleton';

type EnrichedAllocation = Allocation & {
  assetTag: string;
  assetModel: string;
  assetStatus: AssetStatus;
  employeeName: string;
  employeeEmail: string;
  coordinatorName: string;
  overdue: boolean;
};

export function AllocationsPage() {
  const { user, bumpRefresh } = useAuth();
  const toast = useToast();

  const [allocations, setAllocations] = useState<EnrichedAllocation[]>([]);
  const [assets, setAssets] = useState<AssetEnriched[]>([]);
  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [filter, setFilter] = useState<'active' | 'overdue' | 'awaiting' | 'all'>('active');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [allocateOpen, setAllocateOpen] = useState(false);
  const [returnAssetTarget, setReturnAssetTarget] = useState<AssetEnriched | null>(null);
  const [ackingId, setAckingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [alcs, allAssets, emps] = await Promise.all([
        amsService.listAllocations(),
        amsService.getAllAssetsUnpaginated(),
        amsService.getEmployees(),
      ]);
      setAllocations(alcs);
      setAssets(allAssets);
      setEmployees(emps);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const availableAssets = assets.filter((a) => a.status === 'Available');

  const filtered = allocations.filter((alc) => {
    if (filter === 'active') return alc.status === 'Active';
    if (filter === 'overdue') return alc.overdue;
    if (filter === 'awaiting') {
      return alc.status === 'Active' && alc.acknowledgementStatus === 'Waiting for acknowledgement';
    }
    return true;
  });

  const handleSimAck = async (alc: EnrichedAllocation) => {
    setAckingId(alc.id);
    try {
      await amsService.simulateEmployeeAcknowledge(alc.id);
      toast.success(
        'Acknowledgement recorded',
        `${alc.employeeName} confirmed receipt of ${alc.assetTag} (simulated Android app action).`
      );
      bumpRefresh();
      load();
    } catch (err) {
      toast.error('Acknowledgement failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setAckingId(null);
    }
  };

  const openReturnFor = (assetId: string) => {
    const target = assets.find((a) => a.id === assetId);
    if (target) setReturnAssetTarget(target);
  };

  const activeCount = allocations.filter((a) => a.status === 'Active').length;
  const overdueCount = allocations.filter((a) => a.overdue).length;
  const waitingCount = allocations.filter(
    (a) => a.status === 'Active' && a.acknowledgementStatus === 'Waiting for acknowledgement'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Allocations &amp; Returns
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track issued assets, late returns, and employee receipt acknowledgements.
          </p>
        </div>

        {user?.role === 'COORDINATOR' && (
          <button
            type="button"
            onClick={() => setAllocateOpen(true)}
            disabled={availableAssets.length === 0}
            className="btn-primary !py-2 !text-xs"
          >
            <UserPlus className="h-4 w-4" />
            Allocate Asset
          </button>
        )}
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'active', label: `Active (${activeCount})` },
          { key: 'overdue', label: `Overdue (${overdueCount})`, danger: overdueCount > 0 },
          { key: 'awaiting', label: `Waiting for ack (${waitingCount})` },
          { key: 'all', label: `All history (${allocations.length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key as typeof filter)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all border ${
              filter === tab.key
                ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                : tab.danger
                ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <ErrorBanner error={error} onRetry={load} />

      {loading ? (
        <LoadingTable rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No allocations in this view"
          description="Try switching filter tabs or allocate an Available asset to an employee."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-3.5">Asset</th>
                  <th className="px-5 py-3.5">Holder</th>
                  <th className="px-5 py-3.5">Issue / Expected Return</th>
                  <th className="px-5 py-3.5">Acknowledgement</th>
                  <th className="px-5 py-3.5">Allocation Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((alc) => (
                  <tr
                    key={alc.id}
                    className={`transition-colors ${
                      alc.overdue
                        ? 'bg-rose-50/70 dark:bg-rose-500/10 hover:bg-rose-50 dark:hover:bg-rose-500/15'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/assets/${alc.assetId}`}
                        className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline"
                      >
                        {alc.assetTag}
                      </Link>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{alc.assetModel}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{alc.employeeName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{alc.employeeEmail}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs whitespace-nowrap">
                      <p className="text-slate-600 dark:text-slate-300">Issued: {formatDate(alc.issueDate)}</p>
                      <p className={`mt-0.5 font-semibold flex items-center gap-1 ${alc.overdue ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-200'}`}>
                        {alc.overdue && <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
                        Due: {formatDate(alc.expectedReturnDate)}
                        {alc.overdue && ` (${daysOverdue(alc.expectedReturnDate)}d late)`}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      {alc.acknowledgementStatus === 'Acknowledged' ? (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 px-2.5 py-1 text-[11px] font-semibold">
                            <CheckCheck className="h-3.5 w-3.5" />
                            Acknowledged
                          </span>
                          <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                            {alc.acknowledgedByName} · {formatDateTime(alc.acknowledgedAt)}
                          </p>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25 dark:bg-amber-500/15 dark:text-amber-300 px-2.5 py-1 text-[11px] font-semibold">
                          <Clock className="h-3.5 w-3.5" />
                          Waiting for acknowledgement
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 font-semibold ${
                          alc.status === 'Active'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                            : alc.status === 'Returned'
                            ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                        }`}
                      >
                        {alc.status}
                      </span>
                      {alc.actualReturnDate && (
                        <p className="mt-1 text-[10px] text-slate-400">{formatDate(alc.actualReturnDate)}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {alc.status === 'Active' &&
                          alc.acknowledgementStatus === 'Waiting for acknowledgement' && (
                            <button
                              type="button"
                              onClick={() => handleSimAck(alc)}
                              disabled={ackingId === alc.id}
                              title="QA Demo: simulate employee confirming receipt in the Android app"
                              className="btn-secondary !py-1.5 !px-2.5 !text-[11px]"
                            >
                              <Smartphone className="h-3.5 w-3.5 text-sky-500" />
                              Sim Ack
                            </button>
                          )}
                        {user?.role === 'COORDINATOR' && alc.status === 'Active' && (
                          <button
                            type="button"
                            onClick={() => openReturnFor(alc.assetId)}
                            className="btn-success !py-1.5 !px-2.5 !text-[11px]"
                          >
                            <CornerDownLeft className="h-3.5 w-3.5" />
                            Return
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AllocateModal
        open={allocateOpen}
        onClose={() => setAllocateOpen(false)}
        availableAssets={availableAssets}
        employees={employees}
        onSuccess={() => {
          bumpRefresh();
          load();
        }}
        onConflictRefresh={load}
      />

      <ReturnModal
        open={Boolean(returnAssetTarget)}
        onClose={() => setReturnAssetTarget(null)}
        asset={returnAssetTarget}
        onSuccess={() => {
          toast.success('Asset returned', 'Status updated based on condition.');
          bumpRefresh();
          load();
        }}
      />
    </div>
  );
}
