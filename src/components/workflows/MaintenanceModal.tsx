import { useEffect, useState } from 'react';
import { Wrench, CheckCircle2 } from 'lucide-react';
import type { AssetCondition, AssetEnriched, MaintenanceRecord } from '../../types/ams';
import { amsService } from '../../api/amsService';
import { todayIsoDate } from '../../utils/format';
import { isSafeNumber } from '../../utils/validation';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { FormField } from '../ui/FormField';
import { ErrorBanner } from '../ui/ErrorBanner';

interface MaintenanceModalProps {
  open: boolean;
  mode: 'send' | 'complete';
  asset: AssetEnriched | null;
  activeRecord?: MaintenanceRecord | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function MaintenanceModal({
  open,
  mode,
  asset,
  activeRecord,
  onClose,
  onSuccess,
}: MaintenanceModalProps) {
  const [issueDescription, setIssueDescription] = useState('');
  const [serviceDate, setServiceDate] = useState(todayIsoDate());
  const [vendorRef, setVendorRef] = useState('');
  const [cost, setCost] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [newCondition, setNewCondition] = useState<AssetCondition>('Good');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<unknown>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setIssueDescription(activeRecord?.issueDescription ?? '');
      setServiceDate(activeRecord?.serviceDate ?? todayIsoDate());
      setVendorRef(activeRecord?.vendorRef ?? '');
      setCost(activeRecord?.cost !== null && activeRecord?.cost !== undefined ? String(activeRecord.cost) : '');
      setResolutionNotes('');
      setNewCondition('Good');
      setErrors({});
      setError(null);
      setConfirmOpen(false);
    }
  }, [open, mode, activeRecord]);

  if (!asset) return null;

  const validate = () => {
    const next: Record<string, string> = {};
    if (mode === 'send') {
      if (!issueDescription.trim()) next.issueDescription = 'Issue description is required.';
      if (!serviceDate) next.serviceDate = 'Service date is required.';
    }
    if (!isSafeNumber(cost)) {
      next.cost = 'Enter a valid non-negative number (or leave blank).';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleReview = () => {
    setError(null);
    if (validate()) setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    const parsedCost = cost.trim() === '' ? null : Number(cost);
    try {
      if (mode === 'send') {
        await amsService.sendForRepair({
          assetId: asset.id,
          issueDescription,
          serviceDate,
          vendorRef,
          cost: parsedCost,
        });
      } else {
        await amsService.completeRepair({
          assetId: asset.id,
          recordId: activeRecord?.id,
          vendorRef,
          cost: parsedCost,
          resolutionNotes,
          newCondition,
        });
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
        title={mode === 'send' ? 'Send Asset for Repair' : 'Complete Repair'}
        subtitle={
          mode === 'send'
            ? 'Moves asset to Under Maintenance so it cannot be allocated.'
            : 'Marks repair finished and returns asset to Available.'
        }
        footer={
          <>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button
              type="button"
              onClick={handleReview}
              className={mode === 'send' ? 'btn-warning' : 'btn-success'}
            >
              {mode === 'send' ? <Wrench className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
              {mode === 'send' ? 'Review & Send' : 'Review & Complete'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <ErrorBanner error={error} />

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
            <p className="font-mono font-bold text-slate-900 dark:text-white">{asset.assetTag}</p>
            <p className="text-slate-600 dark:text-slate-300">
              {asset.make} {asset.model} · Condition: {asset.condition}
            </p>
          </div>

          {mode === 'send' ? (
            <>
              <FormField label="Issue Description" htmlFor="mnt-issue" required error={errors.issueDescription}>
                <textarea
                  id="mnt-issue"
                  rows={3}
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  placeholder="Describe the hardware or software issue..."
                  className={`input-field ${errors.issueDescription ? 'input-error' : ''}`}
                />
              </FormField>

              <FormField label="Service Date" htmlFor="mnt-date" required error={errors.serviceDate}>
                <input
                  id="mnt-date"
                  type="date"
                  value={serviceDate}
                  onChange={(e) => setServiceDate(e.target.value)}
                  className={`input-field ${errors.serviceDate ? 'input-error' : ''}`}
                />
              </FormField>
            </>
          ) : (
            <>
              <FormField label="Condition After Repair" htmlFor="mnt-cond" required>
                <select
                  id="mnt-cond"
                  value={newCondition}
                  onChange={(e) => setNewCondition(e.target.value as AssetCondition)}
                  className="input-field"
                >
                  <option value="Good">Good</option>
                  <option value="Fair">Fair</option>
                  <option value="New">New</option>
                </select>
              </FormField>
              <FormField label="Resolution Notes" htmlFor="mnt-res">
                <textarea
                  id="mnt-res"
                  rows={2}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Parts replaced, diagnostics passed..."
                  className="input-field"
                />
              </FormField>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Vendor / Ticket Ref (optional)" htmlFor="mnt-vendor">
              <input
                id="mnt-vendor"
                type="text"
                value={vendorRef}
                onChange={(e) => setVendorRef(e.target.value)}
                placeholder="e.g. DELL-SR-9021"
                className="input-field"
              />
            </FormField>

            <FormField label="Repair Cost ₹ (optional)" htmlFor="mnt-cost" error={errors.cost}>
              <input
                id="mnt-cost"
                type="number"
                min="0"
                step="0.01"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="Leave blank if covered"
                className={`input-field ${errors.cost ? 'input-error' : ''}`}
              />
            </FormField>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={confirmOpen}
        title={mode === 'send' ? 'Confirm Send for Repair' : 'Confirm Repair Completed'}
        variant={mode === 'send' ? 'warning' : 'success'}
        confirmLabel={mode === 'send' ? 'Send for Repair' : 'Complete & Make Available'}
        loading={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        description={
          mode === 'send' ? (
            <p>
              Move <strong>{asset.assetTag}</strong> to <strong>Under Maintenance</strong>? It will not be allocatable until the repair is completed.
            </p>
          ) : (
            <p>
              Mark repair complete for <strong>{asset.assetTag}</strong> and return its status to{' '}
              <strong>Available</strong> ({newCondition})?
            </p>
          )
        }
      />
    </>
  );
}
