import { useEffect, useState } from 'react';
import { ArrowLeftRight, Info } from 'lucide-react';
import type { AssetEnriched, Location } from '../../types/ams';
import { amsService } from '../../api/amsService';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { FormField } from '../ui/FormField';
import { ErrorBanner } from '../ui/ErrorBanner';

interface TransferModalProps {
  open: boolean;
  onClose: () => void;
  asset: AssetEnriched | null;
  locations: Location[];
  onSuccess: () => void;
}

export function TransferModal({ open, onClose, asset, locations, onSuccess }: TransferModalProps) {
  const [destinationId, setDestinationId] = useState('');
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setDestinationId('');
      setReason('');
      setFieldError('');
      setError(null);
      setConfirmOpen(false);
    }
  }, [open, asset]);

  if (!asset) return null;

  const destinationOptions = locations.filter((l) => l.id !== asset.locationId);
  const destLoc = locations.find((l) => l.id === destinationId);

  const handleReview = () => {
    setError(null);
    if (!destinationId) {
      setFieldError('Choose a destination location.');
      return;
    }
    setFieldError('');
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await amsService.requestTransfer({
        assetId: asset.id,
        destinationLocationId: destinationId,
        reason,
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
        title="Request Location Transfer"
        subtitle="Requires approver sign-off. The asset stays at its current location until approved."
        footer={
          <>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="button" onClick={handleReview} className="btn-primary">
              <ArrowLeftRight className="h-4 w-4" />
              Submit Request
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <ErrorBanner error={error} />

          <div className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-500/10 p-3 flex items-start gap-2 text-xs text-sky-900 dark:text-sky-200">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Transfers move <strong>Available</strong> assets between locations only. To give an asset to another employee, process a <strong>Return</strong> followed by a new <strong>Allocation</strong>.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">Asset</p>
              <p className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">{asset.assetTag}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">Current Location</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{asset.locationName}</p>
            </div>
          </div>

          <FormField label="Destination Location" htmlFor="tr-dest" required error={fieldError}>
            <select
              id="tr-dest"
              value={destinationId}
              onChange={(e) => setDestinationId(e.target.value)}
              className={`input-field ${fieldError ? 'input-error' : ''}`}
            >
              <option value="">Select destination...</option>
              {destinationOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.city})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Reason / Justification (optional)" htmlFor="tr-reason">
            <textarea
              id="tr-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Team relocation, new hire stock..."
              className="input-field"
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Transfer Request"
        confirmLabel="Send for Approval"
        loading={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        description={
          <>
            <p>
              Submit a Pending transfer request for <strong>{asset.assetTag}</strong> from{' '}
              <strong>{asset.locationName}</strong> to <strong>{destLoc?.name}</strong>?
            </p>
            <p className="text-xs">Nothing about the asset changes until an Approver accepts this request.</p>
          </>
        }
      />
    </>
  );
}
