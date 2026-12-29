import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import type { AssetEnriched, EmployeeProfile } from '../../types/ams';
import { amsService } from '../../api/amsService';
import { ApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { todayIsoDate } from '../../utils/format';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { FormField } from '../ui/FormField';
import { ErrorBanner } from '../ui/ErrorBanner';

interface AllocateModalProps {
  open: boolean;
  onClose: () => void;
  asset?: AssetEnriched | null;
  availableAssets?: AssetEnriched[];
  employees: EmployeeProfile[];
  onSuccess: () => void;
  onConflictRefresh?: () => void;
}

export function AllocateModal({
  open,
  onClose,
  asset,
  availableAssets = [],
  employees,
  onSuccess,
  onConflictRefresh,
}: AllocateModalProps) {
  const { user } = useAuth();
  const toast = useToast();

  const [selectedAssetId, setSelectedAssetId] = useState(asset?.id ?? '');
  const [employeeId, setEmployeeId] = useState('');
  const [issueDate, setIssueDate] = useState(todayIsoDate());
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedAssetId(asset?.id ?? availableAssets[0]?.id ?? '');
      setEmployeeId('');
      setIssueDate(todayIsoDate());
      const defaultDue = new Date();
      defaultDue.setDate(defaultDue.getDate() + 30);
      setExpectedReturnDate(defaultDue.toISOString().slice(0, 10));
      setNotes('');
      setErrors({});
      setSubmitError(null);
      setConfirmOpen(false);
    }
  }, [open, asset, availableAssets]);

  const activeAsset = asset ?? availableAssets.find((a) => a.id === selectedAssetId);
  const selectedEmployee = employees.find((e) => e.id === employeeId);

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!selectedAssetId) next.assetId = 'Please select an Available asset.';
    if (!employeeId) next.employeeId = 'Please select an employee.';
    if (!issueDate) next.issueDate = 'Issue date is required.';
    if (!expectedReturnDate) next.expectedReturnDate = 'Expected return date is required.';
    else if (issueDate && expectedReturnDate < issueDate) {
      next.expectedReturnDate = 'Expected return date cannot be before the issue date.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleReview = () => {
    setSubmitError(null);
    if (validate()) setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await amsService.allocateAsset({
        assetId: selectedAssetId,
        employeeId,
        issueDate,
        expectedReturnDate,
        notes,
      });
      toast.success(
        'Asset allocated',
        `${activeAsset?.assetTag ?? 'Asset'} issued to ${selectedEmployee?.name ?? 'employee'}. Waiting for acknowledgement.`
      );
      setConfirmOpen(false);
      onSuccess();
      onClose();
    } catch (err) {
      setConfirmOpen(false);
      setSubmitError(err);
      if (err instanceof ApiError && err.fieldErrors) setErrors(err.fieldErrors);
      if (err instanceof ApiError && err.isConflict) {
        onConflictRefresh?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        open={open && !confirmOpen}
        onClose={onClose}
        title="Allocate Asset"
        subtitle="Issue an Available asset to an employee. No approval is required."
        footer={
          <>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="button" onClick={handleReview} className="btn-primary">
              <UserPlus className="h-4 w-4" />
              Review &amp; Allocate
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <ErrorBanner error={submitError} />

          {!asset && (
            <FormField label="Available Asset" htmlFor="alloc-asset" required error={errors.assetId}>
              <select
                id="alloc-asset"
                value={selectedAssetId}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                className={`input-field ${errors.assetId ? 'input-error' : ''}`}
              >
                <option value="">Select an Available asset...</option>
                {availableAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.assetTag} — {a.make} {a.model} ({a.locationName})
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {asset && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
              <p className="font-mono font-bold text-slate-900 dark:text-white">{asset.assetTag}</p>
              <p className="text-slate-600 dark:text-slate-300">
                {asset.make} {asset.model} · {asset.locationName}
              </p>
            </div>
          )}

          <FormField label="Employee / Custodian" htmlFor="alloc-emp" required error={errors.employeeId}>
            <select
              id="alloc-emp"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className={`input-field ${errors.employeeId ? 'input-error' : ''}`}
            >
              <option value="">Select employee...</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.employeeCode} · {e.department})
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Issue Date" htmlFor="alloc-issue" required error={errors.issueDate}>
              <input
                id="alloc-issue"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className={`input-field ${errors.issueDate ? 'input-error' : ''}`}
              />
            </FormField>

            <FormField
              label="Expected Return Date"
              htmlFor="alloc-due"
              required
              error={errors.expectedReturnDate}
            >
              <input
                id="alloc-due"
                type="date"
                value={expectedReturnDate}
                onChange={(e) => setExpectedReturnDate(e.target.value)}
                className={`input-field ${errors.expectedReturnDate ? 'input-error' : ''}`}
              />
            </FormField>
          </div>

          <FormField label="Issuing Coordinator" htmlFor="alloc-coord" hint="Auto-filled from your signed-in account.">
            <input
              id="alloc-coord"
              type="text"
              value={`${user?.name ?? ''} (${user?.email ?? ''})`}
              disabled
              className="input-field"
            />
          </FormField>

          <FormField label="Notes (optional)" htmlFor="alloc-notes">
            <textarea
              id="alloc-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Accessories included, charger serial, purpose..."
              className="input-field"
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Asset Allocation"
        confirmLabel="Confirm & Allocate"
        loading={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        description={
          <>
            <p>
              You are about to allocate <strong>{activeAsset?.assetTag}</strong> ({activeAsset?.model}) to{' '}
              <strong>{selectedEmployee?.name}</strong>.
            </p>
            <p className="text-xs">
              Status change: <strong>Available → Allocated</strong>. The employee will be prompted to
              acknowledge receipt in the AMS Android app.
            </p>
          </>
        }
      />
    </>
  );
}
