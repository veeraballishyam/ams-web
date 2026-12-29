import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Printer, FilterX, BarChart3 } from 'lucide-react';
import { amsService } from '../api/amsService';
import {
  ASSET_STATUSES,
  type AssetEnriched,
  type AssetStatus,
  type Category,
  type EmployeeProfile,
  type Location,
} from '../types/ams';
import { downloadCsv } from '../utils/format';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ConditionBadge } from '../components/ui/ConditionBadge';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';

/**
 * Inventory Report (view-only for all 3 website roles).
 * Answers questions like "Which laptops in Chennai are Available?" from one screen.
 * CSV export neutralizes spreadsheet formula injection (CWE-1236).
 */
export function ReportsPage() {
  const [assets, setAssets] = useState<AssetEnriched[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [categoryId, setCategoryId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [status, setStatus] = useState<AssetStatus | ''>('');
  const [employeeId, setEmployeeId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [all, cats, locs, emps] = await Promise.all([
        amsService.getAllAssetsUnpaginated(),
        amsService.getCategories(),
        amsService.getLocations(),
        amsService.getEmployees(),
      ]);
      setAssets(all);
      setCategories(cats);
      setLocations(locs);
      setEmployees(emps);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    return assets.filter((a) => {
      if (categoryId && a.categoryId !== categoryId) return false;
      if (locationId && a.locationId !== locationId) return false;
      if (status && a.status !== status) return false;
      if (employeeId && a.currentCustodianId !== employeeId) return false;
      return true;
    });
  }, [assets, categoryId, locationId, status, employeeId]);

  const counts = useMemo(() => {
    const map: Record<AssetStatus, number> = {
      Available: 0,
      Allocated: 0,
      'Under Maintenance': 0,
      Retired: 0,
      Lost: 0,
    };
    filtered.forEach((a) => {
      map[a.status] += 1;
    });
    return map;
  }, [filtered]);

  const handleExportCsv = () => {
    downloadCsv(
      `ams-inventory-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Asset Tag', 'Serial Number', 'Category', 'Make', 'Model', 'Location', 'Condition', 'Status', 'Custodian'],
      filtered.map((a) => [
        a.assetTag,
        a.serialNumber,
        a.categoryName,
        a.make,
        a.model,
        a.locationName,
        a.condition,
        a.status,
        a.custodianName ?? '',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Inventory Report
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Filter assets by category, location, status, and holder to answer inventory questions in seconds.
          </p>
        </div>

        <div className="no-print flex items-center gap-2">
          <button type="button" onClick={() => window.print()} className="btn-secondary !py-2 !text-xs">
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="btn-primary !py-2 !text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input-field !py-2 !text-xs" aria-label="Filter report by category">
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="input-field !py-2 !text-xs" aria-label="Filter report by location">
          <option value="">All Locations</option>
          {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as AssetStatus | '')} className="input-field !py-2 !text-xs" aria-label="Filter report by status">
          <option value="">All Statuses</option>
          {ASSET_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="input-field !py-2 !text-xs" aria-label="Filter report by employee">
          <option value="">All Holders</option>
          {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
        </select>
        <button
          type="button"
          onClick={() => {
            setCategoryId('');
            setLocationId('');
            setStatus('');
            setEmployeeId('');
          }}
          className="btn-secondary !py-2 !text-xs"
        >
          <FilterX className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {/* Summary counts matching filtered result */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Matching</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-600 dark:text-brand-400 tabular-nums">{filtered.length}</p>
        </div>
        {ASSET_STATUSES.map((s) => (
          <div key={s} className="card p-4">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">{s}</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">{counts[s]}</p>
          </div>
        ))}
      </div>

      <ErrorBanner error={error} onRetry={load} />

      {loading ? (
        <div className="card p-8 animate-pulse h-64" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No assets match this report filter"
          description="Adjust your category, location, status, or holder filter to include inventory items."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-3">Asset Tag</th>
                  <th className="px-5 py-3">Make / Model</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Location</th>
                  <th className="px-5 py-3">Condition</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Holder</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-mono text-xs font-bold">
                      <Link to={`/assets/${a.id}`} className="text-brand-600 dark:text-brand-400 hover:underline">
                        {a.assetTag}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-xs font-semibold text-slate-900 dark:text-white">
                      {a.make} {a.model}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">{a.categoryName}</td>
                    <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">{a.locationName}</td>
                    <td className="px-5 py-3"><ConditionBadge condition={a.condition} /></td>
                    <td className="px-5 py-3"><StatusBadge status={a.status} /></td>
                    <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">{a.custodianName ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
