import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Ban, Clock, CheckSquare, ArrowRight } from 'lucide-react';
import { amsService } from '../api/amsService';
import type { ApprovalRequest, AssetStatus } from '../types/ams';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { canDecideApprovals } from '../utils/rules';
import { formatDateTime } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { FormField } from '../components/ui/FormField';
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

export function ApprovalsPage() {
  const { user, bumpRefresh } = useAuth();
  const toast = useToast();
  const isApprover = Boolean(user && canDecideApprovals(user.role));

  const [requests, setRequests] = useState<EnrichedReq[]>([]);
  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [decisionTarget, setDecisionTarget] = useState<{
    req: EnrichedReq;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [comment, setComment] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await amsService.listRequests();
      setRequests(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pending = requests.filter((r) => r.status === 'Pending');
  const history = requests.filter((r) => r.status !== 'Pending');
  const shown = tab === 'pending' ? pending : history;

  const openDecision = (req: EnrichedReq, decision: 'Approved' | 'Rejected') => {
    setComment('');
    setDecisionError(null);
    setConfirmOpen(false);
    setDecisionTarget({ req, decision });
  };

  const handleConfirm = async () => {
    if (!decisionTarget) return;
    setSubmitting(true);
    setDecisionError(null);
    try {
      await amsService.decideApproval({
        requestId: decisionTarget.req.id,
        decision: decisionTarget.decision,
        comment,
      });
      toast.success(
        `Request ${decisionTarget.decision}`,
        decisionTarget.decision === 'Approved'
          ? decisionTarget.req.type === 'DISPOSAL'
            ? `${decisionTarget.req.assetTag} is now permanently Retired.`
            : `${decisionTarget.req.assetTag} moved to ${decisionTarget.req.destinationLocationName}.`
          : `No changes were made to ${decisionTarget.req.assetTag}.`
      );
      setConfirmOpen(false);
      setDecisionTarget(null);
      bumpRefresh();
      load();
    } catch (err) {
      setConfirmOpen(false);
      setDecisionError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {isApprover ? 'Approvals Queue' : 'Submitted Requests Status'}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {isApprover
            ? 'Review pending transfer and disposal requests. Nothing changes until you approve.'
            : 'View-only tracker showing the status and approver comments for submitted requests.'}
        </p>
      </div>

      <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
        <button
          type="button"
          onClick={() => setTab('pending')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
            tab === 'pending'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Pending ({pending.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
            tab === 'history'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <CheckSquare className="h-3.5 w-3.5" />
          Decided History ({history.length})
        </button>
      </div>

      <ErrorBanner error={error} onRetry={load} />

      {loading ? (
        <div className="card p-8 animate-pulse h-48" />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={tab === 'pending' ? 'All caught up!' : 'No decided requests yet'}
          description={
            tab === 'pending'
              ? 'There are no pending transfer or disposal requests awaiting review.'
              : 'Approved and rejected requests will appear here with comments and timestamps.'
          }
        />
      ) : (
        <div className="space-y-4">
          {shown.map((req) => (
            <div key={req.id} className="card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      req.type === 'TRANSFER'
                        ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                    }`}>
                      {req.type}
                    </span>
                    <Link
                      to={`/assets/${req.assetId}`}
                      className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline"
                    >
                      {req.assetTag}
                    </Link>
                    <span className="text-xs font-medium text-slate-500">{req.assetModel}</span>
                  </div>

                  {/* What would change */}
                  {req.type === 'TRANSFER' ? (
                    <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                      <span>Location change:</span>
                      <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs">{req.sourceLocationName}</span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                      <span className="rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 px-2 py-0.5 text-xs">
                        {req.destinationLocationName}
                      </span>
                    </p>
                  ) : (
                    <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                      <span>Status change:</span>
                      <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs">{req.assetStatus}</span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                      <span className="rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 px-2 py-0.5 text-xs">
                        Retired (Permanent)
                      </span>
                    </p>
                  )}

                  {req.reason && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <strong>Justification:</strong> {req.reason}
                    </p>
                  )}

                  <p className="text-[11px] text-slate-400">
                    Requested by <strong>{req.requestedByName}</strong> · {formatDateTime(req.requestedAt)}
                  </p>
                </div>

                {req.status === 'Pending' && isApprover ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openDecision(req, 'Rejected')}
                      className="btn-secondary !py-2 !text-xs !text-rose-600 dark:!text-rose-400 !border-rose-200 dark:!border-rose-500/30 hover:!bg-rose-50"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => openDecision(req, 'Approved')}
                      className="btn-success !py-2 !text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  </div>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      req.status === 'Pending'
                        ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                        : req.status === 'Approved'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                    }`}
                  >
                    {req.status === 'Pending' && <Clock className="h-3.5 w-3.5" />}
                    {req.status === 'Approved' && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {req.status === 'Rejected' && <Ban className="h-3.5 w-3.5" />}
                    {req.status}
                  </span>
                )}
              </div>

              {req.approverComment && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 p-3 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {req.approverName ?? 'Approver'} ({formatDateTime(req.decidedAt)}):{' '}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">{req.approverComment}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Comment modal */}
      <Modal
        open={Boolean(decisionTarget) && !confirmOpen}
        onClose={() => setDecisionTarget(null)}
        title={
          decisionTarget?.decision === 'Approved'
            ? `Approve ${decisionTarget.req.type === 'TRANSFER' ? 'Transfer' : 'Disposal'}`
            : `Reject ${decisionTarget?.req.type === 'TRANSFER' ? 'Transfer' : 'Disposal'}`
        }
        subtitle={`${decisionTarget?.req.assetTag} — ${decisionTarget?.req.assetModel}`}
        footer={
          <>
            <button type="button" onClick={() => setDecisionTarget(null)} className="btn-secondary">Cancel</button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className={decisionTarget?.decision === 'Approved' ? 'btn-success' : 'btn-danger'}
            >
              Review &amp; {decisionTarget?.decision === 'Approved' ? 'Approve' : 'Reject'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <ErrorBanner error={decisionError} />
          <FormField
            label="Approver Comment"
            htmlFor="app-comment"
            hint="Visible to the coordinator and stored permanently in asset history."
          >
            <textarea
              id="app-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                decisionTarget?.decision === 'Approved'
                  ? 'Optional approval note or disposal instruction...'
                  : 'Explain why this request is rejected...'
              }
              className="input-field"
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmModal
        open={confirmOpen}
        variant={decisionTarget?.decision === 'Approved' ? 'success' : 'danger'}
        title={`Confirm ${decisionTarget?.decision === 'Approved' ? 'Approval' : 'Rejection'}`}
        confirmLabel={decisionTarget?.decision === 'Approved' ? 'Confirm Approve' : 'Confirm Reject'}
        loading={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        description={
          decisionTarget?.decision === 'Approved' ? (
            decisionTarget.req.type === 'DISPOSAL' ? (
              <p>
                Approve disposal for <strong>{decisionTarget.req.assetTag}</strong>? It will immediately become permanently <strong>Retired</strong>.
              </p>
            ) : (
              <p>
                Approve transfer of <strong>{decisionTarget.req.assetTag}</strong> to{' '}
                <strong>{decisionTarget.req.destinationLocationName}</strong>?
              </p>
            )
          ) : (
            <p>
              Reject this request for <strong>{decisionTarget?.req.assetTag}</strong>? Nothing about the asset will change.
            </p>
          )
        }
      />
    </div>
  );
}
