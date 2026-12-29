import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Info, Loader2 } from 'lucide-react';
import { amsService } from '../api/amsService';
import { ApiError } from '../api/client';
import {
  ASSET_CONDITIONS,
  type AssetCondition,
  type Category,
  type Location,
} from '../types/ams';
import { useToast } from '../context/ToastContext';
import { isValidAssetTag, validateDateOrder } from '../utils/validation';
import { FormField } from '../components/ui/FormField';
import { ErrorBanner } from '../components/ui/ErrorBanner';

/**
 * Asset Registration & Edit Form (Administrator ONLY).
 * Strictly enforces:
 *  - NO status field on create or edit (status changes ONLY via lifecycle actions!)
 *  - Duplicate tag / serial number (409) displays inline error beside field & preserves typed input.
 */
export function AssetFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);

  const [assetTag, setAssetTag] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [locationId, setLocationId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [warrantyEndDate, setWarrantyEndDate] = useState('');
  const [condition, setCondition] = useState<AssetCondition>('New');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [cats, locs] = await Promise.all([
          amsService.getCategories(),
          amsService.getLocations(),
        ]);
        if (!active) return;
        setCategories(cats);
        setLocations(locs);

        if (id) {
          const asset = await amsService.getAssetById(id);
          if (!active) return;
          setAssetTag(asset.assetTag);
          setSerialNumber(asset.serialNumber);
          setCategoryId(asset.categoryId);
          setMake(asset.make);
          setModel(asset.model);
          setLocationId(asset.locationId);
          setPurchaseDate(asset.purchaseDate);
          setWarrantyEndDate(asset.warrantyEndDate);
          setCondition(asset.condition);
          setNotes(asset.notes ?? '');
        } else {
          if (cats[0]) setCategoryId(cats[0].id);
          if (locs[0]) setLocationId(locs[0].id);
        }
      } catch (err) {
        if (active) setSubmitError(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!assetTag.trim()) next.assetTag = 'Asset tag is required.';
    else if (!isValidAssetTag(assetTag)) {
      next.assetTag = 'Use 3–32 characters: letters, numbers, hyphens, or underscores.';
    }
    if (!serialNumber.trim()) next.serialNumber = 'Serial number is required.';
    if (!categoryId) next.categoryId = 'Select a category.';
    if (!make.trim()) next.make = 'Manufacturer / make is required.';
    if (!model.trim()) next.model = 'Model name is required.';
    if (!locationId) next.locationId = 'Select a location.';
    if (!purchaseDate) next.purchaseDate = 'Purchase date is required.';
    if (!warrantyEndDate) next.warrantyEndDate = 'Warranty end date is required.';
    if (!validateDateOrder(purchaseDate, warrantyEndDate)) {
      next.warrantyEndDate = 'Warranty end date cannot be earlier than purchase date.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        assetTag,
        serialNumber,
        categoryId,
        make,
        model,
        locationId,
        purchaseDate,
        warrantyEndDate,
        condition,
        notes,
      };
      const saved = isEdit && id
        ? await amsService.updateAsset(id, payload)
        : await amsService.registerAsset(payload);

      toast.success(
        isEdit ? 'Asset updated' : 'Asset registered',
        `${saved.assetTag} has been saved successfully.`
      );
      navigate(`/assets/${saved.id}`);
    } catch (err) {
      setSubmitError(err);
      if (err instanceof ApiError && err.fieldErrors) {
        setErrors(err.fieldErrors); // Preserves all typed values & shows error beside field!
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card p-10 text-center text-sm text-slate-500">
        Loading form...
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to={isEdit && id ? `/assets/${id}` : '/assets'}
          className="btn-secondary !p-2"
          aria-label="Back"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {isEdit ? 'Edit Asset Details' : 'Register New Asset'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Asset tags and serial numbers must be unique across the entire inventory.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/10 p-3.5 flex items-start gap-2.5 text-xs text-indigo-900 dark:text-indigo-200">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Status is intentionally omitted from this form.</strong>{' '}
          {isEdit
            ? 'Asset status changes only through Coordinator lifecycle actions or approved requests.'
            : 'Newly registered assets automatically start as Available.'}
        </span>
      </div>

      <ErrorBanner error={submitError} />

      <form onSubmit={handleSubmit} className="card p-6 sm:p-8 space-y-5" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField
            label="Asset Tag"
            htmlFor="asset-tag"
            required
            error={errors.assetTag}
            hint="Unique company sticker ID (e.g. LAP-0009)"
          >
            <input
              id="asset-tag"
              type="text"
              value={assetTag}
              onChange={(e) => {
                setAssetTag(e.target.value);
                if (errors.assetTag) setErrors((p) => ({ ...p, assetTag: '' }));
              }}
              placeholder="LAP-0009"
              className={`input-field font-mono uppercase ${errors.assetTag ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField
            label="Serial Number"
            htmlFor="asset-serial"
            required
            error={errors.serialNumber}
            hint="Unique manufacturer hardware serial"
          >
            <input
              id="asset-serial"
              type="text"
              value={serialNumber}
              onChange={(e) => {
                setSerialNumber(e.target.value);
                if (errors.serialNumber) setErrors((p) => ({ ...p, serialNumber: '' }));
              }}
              placeholder="SN-TP14-26009"
              className={`input-field font-mono uppercase ${errors.serialNumber ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Category" htmlFor="asset-category" required error={errors.categoryId}>
            <select
              id="asset-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={`input-field ${errors.categoryId ? 'input-error' : ''}`}
            >
              <option value="">Select category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Location" htmlFor="asset-location" required error={errors.locationId}>
            <select
              id="asset-location"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className={`input-field ${errors.locationId ? 'input-error' : ''}`}
            >
              <option value="">Select location...</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.name} ({l.city})</option>
              ))}
            </select>
          </FormField>

          <FormField label="Make / Manufacturer" htmlFor="asset-make" required error={errors.make}>
            <input
              id="asset-make"
              type="text"
              value={make}
              onChange={(e) => setMake(e.target.value)}
              placeholder="e.g. Lenovo, Apple, Dell"
              className={`input-field ${errors.make ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Model" htmlFor="asset-model" required error={errors.model}>
            <input
              id="asset-model"
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="e.g. ThinkPad T14 Gen 4"
              className={`input-field ${errors.model ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Purchase Date" htmlFor="asset-purchase" required error={errors.purchaseDate}>
            <input
              id="asset-purchase"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className={`input-field ${errors.purchaseDate ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Warranty End Date" htmlFor="asset-warranty" required error={errors.warrantyEndDate}>
            <input
              id="asset-warranty"
              type="date"
              value={warrantyEndDate}
              onChange={(e) => setWarrantyEndDate(e.target.value)}
              className={`input-field ${errors.warrantyEndDate ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Condition" htmlFor="asset-condition" required>
            <select
              id="asset-condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as AssetCondition)}
              className="input-field"
            >
              {ASSET_CONDITIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </FormField>
        </div>

        <FormField label="Notes (optional)" htmlFor="asset-notes">
          <textarea
            id="asset-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Hardware specs, included adapters, imaging notes..."
            className="input-field"
          />
        </FormField>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-5">
          <Link to={isEdit && id ? `/assets/${id}` : '/assets'} className="btn-secondary">
            Cancel
          </Link>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? 'Save Changes' : 'Register Asset'}
          </button>
        </div>
      </form>
    </div>
  );
}
