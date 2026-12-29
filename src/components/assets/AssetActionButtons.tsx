import {
  UserPlus,
  CornerDownLeft,
  ArrowLeftRight,
  Wrench,
  CheckCircle2,
  Trash2,
  SearchX,
  PackageCheck,
  Clock,
} from 'lucide-react';
import type { AssetEnriched, UserRole } from '../../types/ams';
import { describePendingRequest, getVisibleAssetActions } from '../../utils/rules';

export type LifecycleAction =
  | 'allocate'
  | 'return'
  | 'transfer'
  | 'repair'
  | 'completeRepair'
  | 'disposal'
  | 'lost'
  | 'found';

interface AssetActionButtonsProps {
  asset: AssetEnriched;
  role: UserRole;
  onAction: (action: LifecycleAction) => void;
}

/**
 * Shyam's asset action button bar.
 * Strictly obeys role + status + Pending-request visibility rules.
 * Admin and Approver see NONE of these buttons. Retired assets show NONE.
 */
export function AssetActionButtons({ asset, role, onAction }: AssetActionButtonsProps) {
  const hasPending = Boolean(asset.pendingRequest && asset.pendingRequest.status === 'Pending');
  const visible = getVisibleAssetActions(role, asset.status, hasPending);
  const pendingMessage = describePendingRequest(asset.pendingRequest);

  const anyVisible = Object.values(visible).some(Boolean);
  if (!anyVisible && !pendingMessage) {
    return null;
  }

  return (
    <div className="space-y-3" data-testid="asset-action-buttons">
      {pendingMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          <Clock className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{pendingMessage}</span>
        </div>
      )}

      {anyVisible && (
        <div className="flex flex-wrap items-center gap-2">
          {visible.allocate && (
            <button type="button" onClick={() => onAction('allocate')} className="btn-primary !py-2 !text-xs">
              <UserPlus className="h-3.5 w-3.5" />
              Allocate
            </button>
          )}
          {visible.returnAsset && (
            <button type="button" onClick={() => onAction('return')} className="btn-success !py-2 !text-xs">
              <CornerDownLeft className="h-3.5 w-3.5" />
              Return
            </button>
          )}
          {visible.transfer && (
            <button type="button" onClick={() => onAction('transfer')} className="btn-secondary !py-2 !text-xs">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Transfer
            </button>
          )}
          {visible.sendForRepair && (
            <button type="button" onClick={() => onAction('repair')} className="btn-warning !py-2 !text-xs">
              <Wrench className="h-3.5 w-3.5" />
              Send for repair
            </button>
          )}
          {visible.completeRepair && (
            <button type="button" onClick={() => onAction('completeRepair')} className="btn-success !py-2 !text-xs">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Complete repair
            </button>
          )}
          {visible.requestDisposal && (
            <button type="button" onClick={() => onAction('disposal')} className="btn-secondary !py-2 !text-xs !text-rose-600 dark:!text-rose-400 !border-rose-200 dark:!border-rose-500/30 hover:!bg-rose-50 dark:hover:!bg-rose-500/10">
              <Trash2 className="h-3.5 w-3.5" />
              Request disposal
            </button>
          )}
          {visible.markAsLost && (
            <button type="button" onClick={() => onAction('lost')} className="btn-danger !py-2 !text-xs">
              <SearchX className="h-3.5 w-3.5" />
              Mark as lost
            </button>
          )}
          {visible.markAsFound && (
            <button type="button" onClick={() => onAction('found')} className="btn-success !py-2 !text-xs">
              <PackageCheck className="h-3.5 w-3.5" />
              Mark as found
            </button>
          )}
        </div>
      )}
    </div>
  );
}
