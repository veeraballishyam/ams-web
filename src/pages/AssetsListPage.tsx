import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  FilterX,
  ChevronLeft,
  ChevronRight,
  Boxes,
  Clock,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { amsService } from '../api/amsService';
import {
  ASSET_CONDITIONS,
  ASSET_STATUSES,
  type AssetCondition,
  type AssetEnriched,
  type AssetStatus,
  type Category,
  type EmployeeProfile,
  type Location,
  type PaginatedResult,
} from '../types/ams';
import { useAuth } from '../context/AuthContext';
import { canRegisterOrEditAssets } from '../utils/rules';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ConditionBadge } from '../components/ui/ConditionBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingTable } from '../components/ui/LoadingSkeleton';
import { ErrorBanner } from '../components/ui/ErrorBanner';

export function AssetsListPage() {
  const { user, refreshKey } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);

  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '');
  const [categoryId, setCategoryId] = useState(searchParams.get('categoryId') ?? '');
  const [locationId, setLocationId] = useState(searchParams.get('locationId') ?? '');
  const [status, setStatus] = useState<AssetStatus | ''>((searchParams.get('status') as AssetStatus) ?? '');
  const [condition, setCondition] = useState<AssetCondition | ''>((searchParams.get('condition') as AssetCondition) ?? '');
  const [employeeId, setEmployeeId] = useState(searchParams.get('employeeId') ?? '');
  const [page, setPage] = useState(Number(searchParams.get('page') ?? 1) || 1);

  const [result, setResult] = useState<PaginatedResult<AssetEnriched> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Sync URL params when navigated from Dashboard clicks
  useEffect(() => {
    setSearchInput(searchParams.get('search') ?? '');
    setCategoryId(searchParams.get('categoryId') ?? '');
    setLocationId(searchParams.get('locationId') ?? '');
    setStatus((searchParams.get('status') as AssetStatus) ?? '');
    setCondition((searchParams.get('condition') as AssetCondition) ?? '');
    setEmployeeId(searchParams.get('employeeId') ?? '');
    setPage(Number(searchParams.get('page') ?? 1) || 1);
  }, [searchParams]);

  useEffect(() => {
    Promise.all([
      amsService.getCategories(),
      amsService.getLocations(),
      amsService.getEmployees(),
    ])
      .then(([cats, locs, emps]) => {
        setCategories(cats);
        setLocations(locs);
        setEmployees(emps);
      })
      .catch(() => {
        // Error surface handled by main fetch
      });
  }, [refreshKey]);

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await amsService.listAssets({
        search: searchParams.get('search') ?? undefined,
        categoryId: searchParams.get('categoryId') ?? undefined,
        locationId: searchParams.get('locationId') ?? undefined,
        status: (searchParams.get('status') as AssetStatus) || '',
        condition: (searchParams.get('condition') as AssetCondition) || '',
        employeeId: searchParams.get('employeeId') ?? undefined,
        page: Number(searchParams.get('page') ?? 1) || 1,
        pageSize: 8,
      });
      setResult(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets, refreshKey]);

  const applyFilter = (patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v) next.set(k, v);
      else next.delete(k);
    });
    if (!('page' in patch)) next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (q) {
      try {
        const exact = await amsService.getAssetByTag(q);
        if (exact) {
          navigate(`/assets/${exact.id}`);
          return;
        }
      } catch {
        // Fall through to filtered list
      }
    }
    applyFilter({ search: q });
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const hasFilters = Boolean(
    searchParams.get('search') ||
      searchParams.get('categoryId') ||
      searchParams.get('locationId') ||
      searchParams.get('status') ||
      searchParams.get('condition') ||
      searchParams.get('employeeId')
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Assets Inventory
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search by asset tag, serial number, or model. Typing an exact tag opens it immediately.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {result && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <Zap className="h-3 w-3 text-emerald-500" />
              {result.queryTimeMs} ms ({result.total} found)
            </span>
          )}
          {user && canRegisterOrEditAssets(user.role) && (
            <Link to="/assets/new" className="btn-primary !py-2 !text-xs">
              <Plus className="h-4 w-4" />
              Register asset
            </Link>
          )}
        </div>
      </div>

      {/* Search & Multi-filter bar */}
      <div className="card p-4 space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search tag (e.g. LAP-0001), serial number, or model..."
              aria-label="Search assets"
              className="input-field pl-10"
            />
          </div>
          <button type="submit" className="btn-primary !px-5">
            Search
          </button>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="btn-secondary">
              <FilterX className="h-4 w-4" />
              Clear
            </button>
          )}
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <select
            aria-label="Filter by category"
            value={categoryId}
            onChange={(e) => applyFilter({ categoryId: e.target.value })}
            className="input-field !py-2 !text-xs"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by location"
            value={locationId}
            onChange={(e) => applyFilter({ locationId: e.target.value })}
            className="input-field !py-2 !text-xs"
          >
            <option value="">All Locations</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => applyFilter({ status: e.target.value })}
            className="input-field !py-2 !text-xs"
          >
            <option value="">All Statuses</option>
            {ASSET_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            aria-label="Filter by condition"
            value={condition}
            onChange={(e) => applyFilter({ condition: e.target.value })}
            className="input-field !py-2 !text-xs"
          >
            <option value="">All Conditions</option>
            {ASSET_CONDITIONS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Filter by assigned employee"
            value={employeeId}
            onChange={(e) => applyFilter({ employeeId: e.target.value })}
            className="input-field !py-2 !text-xs"
          >
            <option value="">All Custodians</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.name}</option>
            ))}
          </select>
        </div>
      </div>

      <ErrorBanner error={error} onRetry={fetchAssets} />

      {loading ? (
        <LoadingTable rows={6} />
      ) : result && result.items.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No matching assets found"
          description={
            hasFilters
              ? 'Try clearing or broadening one of your filters to see more inventory items.'
              : 'No assets have been registered yet. Administrators can register the first asset.'
          }
          action={
            hasFilters ? (
              <button type="button" onClick={clearFilters} className="btn-secondary">
                <FilterX className="h-4 w-4" />
                Reset all filters
              </button>
            ) : undefined
          }
        />
      ) : result ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-3.5">Asset Tag</th>
                  <th className="px-5 py-3.5">Device / Serial</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5">Condition</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Holder</th>
                  <th className="px-5 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.items.map((asset) => (
                  <tr
                    key={asset.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group"
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <Link
                        to={`/assets/${asset.id}`}
                        className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline"
                      >
                        {asset.assetTag}
                      </Link>
                      {asset.pendingRequest && (
                        <span className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                          <Clock className="h-3 w-3" />
                          Pending {asset.pendingRequest.type.toLowerCase()}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {asset.make} {asset.model}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">{asset.serialNumber}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {asset.categoryName}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {asset.locationName}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <ConditionBadge condition={asset.condition} />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <StatusBadge status={asset.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {asset.custodianName ?? <span className="text-slate-400">—</span>}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <Link
                        to={`/assets/${asset.id}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-500/15 dark:hover:text-brand-300 transition-colors"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Page <strong>{result.page}</strong> of <strong>{result.totalPages}</strong> ·{' '}
              {result.total} total asset{result.total === 1 ? '' : 's'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => applyFilter({ page: String(page - 1) })}
                className="btn-secondary !py-1.5 !px-3 !text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= result.totalPages}
                onClick={() => applyFilter({ page: String(page + 1) })}
                className="btn-secondary !py-1.5 !px-3 !text-xs"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
