import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { AssetEnriched } from '../../types/ams';
import { amsService } from '../../api/amsService';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { FormField } from '../ui/FormField';
import { ErrorBanner } from '../ui/ErrorBanner';

interface DisposalModalProps {
  open: boolean;
  asset: AssetEnriched | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function DisposalModal({ open, asset, onClose, onSuccess }: DisposalModalProps) {
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setFieldError('');
      setError(null);
      setConfirmOpen(false);
    }
  }, [open, asset]);

  if (!asset) return null;

  const handleReview = () => {
    setError(null);
    if (!reason.trim()) {
      setFieldError('Please explain why this asset should be retired/disposed.');
      return;
    }
    setFieldError('');
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await amsService.requestDisposal({ assetId: asset.id, reason });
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
        title="Request Asset Disposal"
        subtitle="The asset becomes Retired ONLY after an Approver approves this request."
        footer={
          <>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="button" onClick={handleReview} className="btn-danger">
              <Trash2 className="h-4 w-4" />
              Submit Disposal Request
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <ErrorBanner error={error} />

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
            <p className="font-mono font-bold text-slate-900 dark:text-white">{asset.assetTag}</p>
            <p className="text-slate-600 dark:text-slate-300">
              {asset.make} {asset.model} · Status: {asset.status} · Condition: {asset.condition}
            </p>
          </div>

          <FormField label="Reason for Disposal" htmlFor="dsp-reason" required error={fieldError}>
            <textarea
              id="dsp-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Beyond economical repair, obsolete hardware..."
              className={`input-field ${fieldError ? 'input-error' : ''}`}
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmModal
        open={confirmOpen}
        variant="danger"
        title="Confirm Disposal Request"
        confirmLabel="Submit for Approval"
        loading={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        description={
          <>
            <p>
              Submit a Pending disposal request for <strong>{asset.assetTag}</strong>?
            </p>
            <p className="text-xs">
              Once an Approver approves it, the asset becomes permanently <strong>Retired</strong> with no action buttons remaining.
            </p>
          </>
        }
      />
    </>
  );
}
