import { useEffect, useState } from 'react';
import { CornerDownLeft, ArrowRight, Info } from 'lucide-react';
import { ASSET_CONDITIONS, type AssetCondition, type AssetEnriched } from '../../types/ams';
import { amsService } from '../../api/amsService';
import { getConditionGuidance, getStatusAfterReturn } from '../../utils/rules';
import { todayIsoDate } from '../../utils/format';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { FormField } from '../ui/FormField';
import { StatusBadge } from '../ui/StatusBadge';
import { ErrorBanner } from '../ui/ErrorBanner';

interface ReturnModalProps {
  open: boolean;
  onClose: () => void;
  asset: AssetEnriched | null;
  onSuccess: () => void;
}

export function ReturnModal({ open, onClose, asset, onSuccess }: ReturnModalProps) {
  const [returnDate, setReturnDate] = useState(todayIsoDate());
  const [condition, setCondition] = useState<AssetCondition>('Good');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [fieldError, setFieldError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReturnDate(todayIsoDate());
      setCondition('Good');
      setNotes('');
      setError(null);
      setFieldError('');
      setConfirmOpen(false);
    }
  }, [open, asset]);

  if (!asset) return null;

  const nextStatus = getStatusAfterReturn(condition);

  const handleReview = () => {
    setError(null);
    if (!returnDate) {
      setFieldError('Return date is required.');
      return;
    }
    setFieldError('');
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await amsService.returnAsset({
        assetId: asset.id,
        returnDate,
        condition,
        notes,
      });
      setConfirmOpen(false);
      onSuccess();
      onClose();
    } catch (err) {
      setConfirmOpen(false);
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        open={open && !confirmOpen}
        onClose={onClose}
        title="Process Asset Return"
        subtitle="Condition determines the next status automatically. Retired is never set on return."
        footer={
          <>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="button" onClick={handleReview} className="btn-success">
              <CornerDownLeft className="h-4 w-4" />
              Review &amp; Return
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <ErrorBanner error={error} />

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
            <p className="font-mono font-bold text-slate-900 dark:text-white">{asset.assetTag}</p>
            <p className="text-slate-600 dark:text-slate-300">
              Currently held by <strong>{asset.custodianName ?? 'Employee'}</strong>
            </p>
          </div>

          <FormField label="Return Date" htmlFor="ret-date" required error={fieldError}>
            <input
              id="ret-date"
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className={`input-field ${fieldError ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Returned Condition" htmlFor="ret-cond" required>
            <select
              id="ret-cond"
              value={condition}
              onChange={(e) => setCondition(e.target.value as AssetCondition)}
              className="input-field"
            >
              {ASSET_CONDITIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </FormField>

          {/* Live resulting status preview */}
          <div className="rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-50/70 dark:bg-brand-500/10 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300 mb-2">
              Resulting Status Preview
            </p>
            <div className="flex items-center gap-2.5 flex-wrap">
              <StatusBadge status="Allocated" />
              <ArrowRight className="h-4 w-4 text-slate-400" />
              <StatusBadge status={nextStatus} />
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-brand-600 dark:text-brand-400" />
              <span>{getConditionGuidance(condition)}</span>
            </p>
          </div>

          <FormField label="Condition Notes" htmlFor="ret-notes">
            <textarea
              id="ret-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Screen check, charger returned, damage details..."
              className="input-field"
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Asset Return"
        variant={nextStatus === 'Under Maintenance' ? 'warning' : 'success'}
        confirmLabel="Confirm Return"
        loading={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        description={
          <>
            <p>
              Return <strong>{asset.assetTag}</strong> from <strong>{asset.custodianName ?? 'employee'}</strong>{' '}
              in <strong>{condition}</strong> condition?
            </p>
            <p className="text-xs">
              Resulting status will be <strong>{nextStatus}</strong>.
              {condition === 'Beyond Repair' && ' You can submit a Disposal request afterwards to retire it.'}
            </p>
          </>
        }
      />
    </>
  );
}
