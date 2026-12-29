import { useEffect, useState } from 'react';
import { SearchX, PackageCheck } from 'lucide-react';
import type { AssetEnriched } from '../../types/ams';
import { amsService } from '../../api/amsService';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { FormField } from '../ui/FormField';
import { ErrorBanner } from '../ui/ErrorBanner';

interface LostFoundModalProps {
  open: boolean;
  mode: 'lost' | 'found';
  asset: AssetEnriched | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function LostFoundModal({ open, mode, asset, onClose, onSuccess }: LostFoundModalProps) {
  const [note, setNote] = useState('');
  const [resultingStatus, setResultingStatus] = useState<'Available' | 'Under Maintenance'>('Available');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setNote('');
      setResultingStatus('Available');
      setFieldError('');
      setError(null);
      setConfirmOpen(false);
    }
  }, [open, mode, asset]);

  if (!asset) return null;

  const handleReview = () => {
    setError(null);
    if (mode === 'lost' && !note.trim()) {
      setFieldError('A note describing when/where the asset went missing is required.');
      return;
    }
    setFieldError('');
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'lost') {
        await amsService.markAsLost({ assetId: asset.id, note });
      } else {
        await amsService.markAsFound({ assetId: asset.id, resultingStatus, note });
      }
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
        title={mode === 'lost' ? 'Mark Asset as Lost' : 'Mark Asset as Found'}
        subtitle={
          mode === 'lost'
            ? 'Coordinator-only action. Automatically closes any open allocation.'
            : 'Choose whether the recovered asset is Available or Under Maintenance.'
        }
        footer={
          <>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button
              type="button"
              onClick={handleReview}
              className={mode === 'lost' ? 'btn-danger' : 'btn-success'}
            >
              {mode === 'lost' ? <SearchX className="h-4 w-4" /> : <PackageCheck className="h-4 w-4" />}
              {mode === 'lost' ? 'Review & Mark Lost' : 'Review & Mark Found'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <ErrorBanner error={error} />

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
            <p className="font-mono font-bold text-slate-900 dark:text-white">{asset.assetTag}</p>
            <p className="text-slate-600 dark:text-slate-300">
              {asset.make} {asset.model} · Current status: {asset.status}
            </p>
            {mode === 'lost' && asset.status === 'Allocated' && (
              <p className="mt-1 font-semibold text-rose-600 dark:text-rose-400">
                Open allocation for {asset.custodianName ?? 'current custodian'} will be automatically closed.
              </p>
            )}
          </div>

          {mode === 'found' && (
            <FormField label="Recovered Asset Status" htmlFor="found-status" required>
              <select
                id="found-status"
                value={resultingStatus}
                onChange={(e) => setResultingStatus(e.target.value as 'Available' | 'Under Maintenance')}
                className="input-field"
              >
                <option value="Available">Available (ready for allocation)</option>
                <option value="Under Maintenance">Under Maintenance (needs inspection/repair)</option>
              </select>
            </FormField>
          )}

          <FormField
            label={mode === 'lost' ? 'Incident Note' : 'Recovery Note (optional)'}
            htmlFor="lost-note"
            required={mode === 'lost'}
            error={fieldError}
          >
            <textarea
              id="lost-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                mode === 'lost'
                  ? 'Where and when last seen, police/IT wipe status...'
                  : 'Where found and physical condition observed...'
              }
              className={`input-field ${fieldError ? 'input-error' : ''}`}
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmModal
        open={confirmOpen}
        variant={mode === 'lost' ? 'danger' : 'success'}
        title={mode === 'lost' ? 'Confirm Mark as Lost' : 'Confirm Asset Found'}
        confirmLabel={mode === 'lost' ? 'Mark as Lost' : 'Mark as Found'}
        loading={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        description={
          mode === 'lost' ? (
            <p>
              Mark <strong>{asset.assetTag}</strong> as <strong>Lost</strong>?
              {asset.status === 'Allocated' && ' Its open allocation will be closed immediately.'}
            </p>
          ) : (
            <p>
              Restore <strong>{asset.assetTag}</strong> from Lost to <strong>{resultingStatus}</strong>?
            </p>
          )
        }
      />
    </>
  );
}
