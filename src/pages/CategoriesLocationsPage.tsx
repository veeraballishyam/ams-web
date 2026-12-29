import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FolderKanban, MapPin, Plus, Edit3, Loader2 } from 'lucide-react';
import { amsService } from '../api/amsService';
import { ApiError } from '../api/client';
import type { Category, Location } from '../types/ams';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/ui/Modal';
import { FormField } from '../components/ui/FormField';
import { ErrorBanner } from '../components/ui/ErrorBanner';

/** Admin-only page for managing asset Categories and Locations. */
export function CategoriesLocationsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<'categories' | 'locations'>('categories');
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catErrors, setCatErrors] = useState<Record<string, string>>({});
  const [catSubmitErr, setCatSubmitErr] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  // Location modal state
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLoc, setEditingLoc] = useState<Location | null>(null);
  const [locName, setLocName] = useState('');
  const [locBuilding, setLocBuilding] = useState('');
  const [locCity, setLocCity] = useState('');
  const [locDesc, setLocDesc] = useState('');
  const [locErrors, setLocErrors] = useState<Record<string, string>>({});
  const [locSubmitErr, setLocSubmitErr] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, locs] = await Promise.all([
        amsService.getCategories(),
        amsService.getLocations(),
      ]);
      setCategories(cats);
      setLocations(locs);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openNewCat = () => {
    setEditingCat(null);
    setCatName('');
    setCatDesc('');
    setCatErrors({});
    setCatSubmitErr(null);
    setCatModalOpen(true);
  };

  const openEditCat = (cat: Category) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatDesc(cat.description);
    setCatErrors({});
    setCatSubmitErr(null);
    setCatModalOpen(true);
  };

  const submitCat = async (e: FormEvent) => {
    e.preventDefault();
    setCatErrors({});
    setCatSubmitErr(null);
    if (!catName.trim()) {
      setCatErrors({ name: 'Category name is required.' });
      return;
    }
    setSaving(true);
    try {
      if (editingCat) {
        await amsService.updateCategory(editingCat.id, { name: catName, description: catDesc });
        toast.success('Category updated', `"${catName.trim()}" is now updated in all dropdowns.`);
      } else {
        await amsService.createCategory({ name: catName, description: catDesc });
        toast.success('Category added', `"${catName.trim()}" now appears in registration forms.`);
      }
      setCatModalOpen(false);
      load();
    } catch (err) {
      setCatSubmitErr(err);
      if (err instanceof ApiError && err.fieldErrors) setCatErrors(err.fieldErrors);
    } finally {
      setSaving(false);
    }
  };

  const openNewLoc = () => {
    setEditingLoc(null);
    setLocName('');
    setLocBuilding('');
    setLocCity('');
    setLocDesc('');
    setLocErrors({});
    setLocSubmitErr(null);
    setLocModalOpen(true);
  };

  const openEditLoc = (loc: Location) => {
    setEditingLoc(loc);
    setLocName(loc.name);
    setLocBuilding(loc.building);
    setLocCity(loc.city);
    setLocDesc(loc.description);
    setLocErrors({});
    setLocSubmitErr(null);
    setLocModalOpen(true);
  };

  const submitLoc = async (e: FormEvent) => {
    e.preventDefault();
    setLocErrors({});
    setLocSubmitErr(null);
    const errs: Record<string, string> = {};
    if (!locName.trim()) errs.name = 'Location name is required.';
    if (!locCity.trim()) errs.city = 'City is required.';
    if (Object.keys(errs).length) {
      setLocErrors(errs);
      return;
    }
    setSaving(true);
    try {
      const payload = { name: locName, building: locBuilding, city: locCity, description: locDesc };
      if (editingLoc) {
        await amsService.updateLocation(editingLoc.id, payload);
        toast.success('Location updated', `"${locName.trim()}" updated across forms and filters.`);
      } else {
        await amsService.createLocation(payload);
        toast.success('Location added', `"${locName.trim()}" now appears in registration and transfer forms.`);
      }
      setLocModalOpen(false);
      load();
    } catch (err) {
      setLocSubmitErr(err);
      if (err instanceof ApiError && err.fieldErrors) setLocErrors(err.fieldErrors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Categories &amp; Locations
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Administrator setup. New items immediately appear in asset registration, search, and transfer forms.
          </p>
        </div>

        <button
          type="button"
          onClick={tab === 'categories' ? openNewCat : openNewLoc}
          className="btn-primary !py-2 !text-xs"
        >
          <Plus className="h-4 w-4" />
          Add {tab === 'categories' ? 'Category' : 'Location'}
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
            tab === 'categories'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <FolderKanban className="h-3.5 w-3.5" />
          Categories ({categories.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('locations')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
            tab === 'locations'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <MapPin className="h-3.5 w-3.5" />
          Locations ({locations.length})
        </button>
      </div>

      <ErrorBanner error={error} onRetry={load} />

      {loading ? (
        <div className="card p-8 animate-pulse h-48" />
      ) : tab === 'categories' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <div key={cat.id} className="card p-5 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{cat.name}</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {cat.description || 'No description'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openEditCat(cat)}
                className="btn-secondary !p-2"
                aria-label={`Edit category ${cat.name}`}
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {locations.map((loc) => (
            <div key={loc.id} className="card p-5 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{loc.name}</h3>
                <p className="mt-0.5 text-xs font-medium text-brand-600 dark:text-brand-400">{loc.city}</p>
                {loc.building && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{loc.building}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => openEditLoc(loc)}
                className="btn-secondary !p-2"
                aria-label={`Edit location ${loc.name}`}
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'Add Category'}
        footer={
          <>
            <button type="button" onClick={() => setCatModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="cat-form" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingCat ? 'Save' : 'Create Category'}
            </button>
          </>
        }
      >
        <form id="cat-form" onSubmit={submitCat} className="space-y-4">
          <ErrorBanner error={catSubmitErr} />
          <FormField label="Category Name" htmlFor="cat-name" required error={catErrors.name}>
            <input
              id="cat-name"
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="e.g. Docking Station"
              className={`input-field ${catErrors.name ? 'input-error' : ''}`}
            />
          </FormField>
          <FormField label="Description" htmlFor="cat-desc">
            <textarea
              id="cat-desc"
              rows={2}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="input-field"
            />
          </FormField>
        </form>
      </Modal>

      {/* Location Modal */}
      <Modal
        open={locModalOpen}
        onClose={() => setLocModalOpen(false)}
        title={editingLoc ? 'Edit Location' : 'Add Location'}
        footer={
          <>
            <button type="button" onClick={() => setLocModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="loc-form" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingLoc ? 'Save' : 'Create Location'}
            </button>
          </>
        }
      >
        <form id="loc-form" onSubmit={submitLoc} className="space-y-4">
          <ErrorBanner error={locSubmitErr} />
          <FormField label="Location Name" htmlFor="loc-name" required error={locErrors.name}>
            <input
              id="loc-name"
              type="text"
              value={locName}
              onChange={(e) => setLocName(e.target.value)}
              placeholder="e.g. Pune Office"
              className={`input-field ${locErrors.name ? 'input-error' : ''}`}
            />
          </FormField>
          <FormField label="City" htmlFor="loc-city" required error={locErrors.city}>
            <input
              id="loc-city"
              type="text"
              value={locCity}
              onChange={(e) => setLocCity(e.target.value)}
              placeholder="e.g. Pune"
              className={`input-field ${locErrors.city ? 'input-error' : ''}`}
            />
          </FormField>
          <FormField label="Building / Floor" htmlFor="loc-bld">
            <input
              id="loc-bld"
              type="text"
              value={locBuilding}
              onChange={(e) => setLocBuilding(e.target.value)}
              placeholder="e.g. Tech Park, Floor 3"
              className="input-field"
            />
          </FormField>
          <FormField label="Description" htmlFor="loc-desc">
            <textarea
              id="loc-desc"
              rows={2}
              value={locDesc}
              onChange={(e) => setLocDesc(e.target.value)}
              className="input-field"
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
