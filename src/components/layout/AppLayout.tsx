import { useState, type FormEvent, type ReactNode } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Boxes,
  FolderKanban,
  BarChart3,
  ArrowLeftRight,
  Wrench,
  CheckSquare,
  SearchCode,
  ShieldAlert,
  UserCheck,
  Search,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  AlertTriangle,
  FlaskConical,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useFaultSim } from '../../context/FaultSimContext';
import { useToast } from '../../context/ToastContext';
import { amsService } from '../../api/amsService';
import { API_CONFIG } from '../../api/client';
import {
  ROLE_LABELS,
  canManageCategoriesAndLocations,
  canManageLost,
  canRegisterOrEditAssets,
  canViewRequests,
} from '../../utils/rules';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: string;
  section: 'core' | 'lifecycle' | 'quality';
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { activeFault, clearFault } = useFaultSim();
  const toast = useToast();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickTag, setQuickTag] = useState('');
  const [tagSearching, setTagSearching] = useState(false);

  if (!user) return null;

  // Dynamic role-based navigation menu (Suhas + Shyam merged cleanly)
  const navItems: NavItem[] = [
    { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, section: 'core' },
    { to: '/assets', label: 'Assets', icon: <Boxes className="h-4 w-4" />, section: 'core' },
    { to: '/reports', label: 'Inventory Report', icon: <BarChart3 className="h-4 w-4" />, section: 'core' },
  ];

  if (canManageCategoriesAndLocations(user.role)) {
    navItems.push({
      to: '/admin/taxonomy',
      label: 'Categories & Locations',
      icon: <FolderKanban className="h-4 w-4" />,
      section: 'core',
    });
  }

  // Shyam's workflow pages — tailored per role
  if (user.role === 'COORDINATOR') {
    navItems.push(
      { to: '/allocations', label: 'Allocations', icon: <UserCheck className="h-4 w-4" />, section: 'lifecycle' },
      { to: '/transfers', label: 'Transfers & Disposals', icon: <ArrowLeftRight className="h-4 w-4" />, section: 'lifecycle' },
      { to: '/maintenance', label: 'Maintenance', icon: <Wrench className="h-4 w-4" />, section: 'lifecycle' },
    );
  }
  if (canViewRequests(user.role)) {
    navItems.push({
      to: '/approvals',
      label: user.role === 'APPROVER' ? 'Approvals Queue' : 'Requests Status',
      icon: <CheckSquare className="h-4 w-4" />,
      section: 'lifecycle',
    });
  }
  if (canManageLost(user.role)) {
    navItems.push({
      to: '/lost',
      label: 'Lost & Found',
      icon: <SearchCode className="h-4 w-4" />,
      section: 'lifecycle',
    });
  }

  navItems.push({
    to: '/qa',
    label: 'QA & Security Testing',
    icon: <FlaskConical className="h-4 w-4" />,
    section: 'quality',
  });

  const handleExactTagLookup = async (e: FormEvent) => {
    e.preventDefault();
    const q = quickTag.trim();
    if (!q) return;
    setTagSearching(true);
    try {
      const exact = await amsService.getAssetByTag(q);
      if (exact) {
        setQuickTag('');
        navigate(`/assets/${exact.id}`);
      } else {
        navigate(`/assets?search=${encodeURIComponent(q)}`);
      }
    } catch (err) {
      toast.error('Lookup failed', err instanceof Error ? err.message : 'Unable to search asset tag.');
    } finally {
      setTagSearching(false);
    }
  };

  const renderSection = (title: string, items: NavItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          {title}
        </p>
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `group flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/25'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-2.5 truncate">
                  <span className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {isActive && <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-75" />}
              </>
            )}
          </NavLink>
        ))}
      </div>
    );
  };

  const coreItems = navItems.filter((i) => i.section === 'core');
  const lifecycleItems = navItems.filter((i) => i.section === 'lifecycle');
  const qualityItems = navItems.filter((i) => i.section === 'quality');

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-100 dark:border-slate-800">
        <Link to="/dashboard" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-sky-500 text-white shadow-sm">
            <Boxes className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
              AssetFlow <span className="text-brand-600 dark:text-brand-400">AMS</span>
            </p>
            <p className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
              {API_CONFIG.useMock ? 'Demo API Mode' : 'Live Spring API'}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role-aware nav */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {renderSection('Inventory', coreItems)}
        {renderSection('Asset Lifecycle', lifecycleItems)}
        {renderSection('Quality & Security', qualityItems)}
      </nav>

      {/* Signed-in user card */}
      <div className="border-t border-slate-100 dark:border-slate-800 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 dark:from-brand-500 dark:to-sky-500 text-xs font-bold text-white">
            {user.avatarInitials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{user.name}</p>
            <p className="truncate text-[11px] font-medium text-brand-600 dark:text-brand-400">
              {ROLE_LABELS[user.role]}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Desktop sidebar */}
      <aside className="no-print hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full animate-slide-in-right">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Active fault simulator warning banner */}
        {activeFault !== 'none' && (
          <div className="no-print bg-amber-500 text-white px-4 py-2 flex items-center justify-between gap-3 text-xs font-semibold">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Fault Simulator active: <code>{activeFault}</code> — API requests will intentionally fail until cleared.
            </span>
            <button
              type="button"
              onClick={clearFault}
              className="rounded-lg bg-white/20 hover:bg-white/30 px-2.5 py-1 text-[11px] font-bold transition-colors shrink-0"
            >
              Disable
            </button>
          </div>
        )}

        {/* Top header */}
        <header className="no-print sticky top-0 z-30 h-16 border-b border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleExactTagLookup} className="relative flex-1 max-w-md hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={quickTag}
                onChange={(e) => setQuickTag(e.target.value)}
                placeholder="Jump by exact asset tag (e.g. LAP-0001) or search..."
                aria-label="Quick asset tag lookup"
                disabled={tagSearching}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition-all"
              />
            </form>
          </div>

          <div className="flex items-center gap-2">
            {canRegisterOrEditAssets(user.role) && (
              <Link to="/assets/new" className="btn-primary !py-2 !px-3 !text-xs hidden md:inline-flex">
                <Plus className="h-3.5 w-3.5" />
                Register asset
              </Link>
            )}

            <Link
              to="/qa"
              title="Open QA, Failure Simulator & Security Hub"
              className={`rounded-xl p-2 transition-colors ${
                activeFault !== 'none'
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
              aria-label="QA and failure simulator"
            >
              {activeFault !== 'none' ? (
                <ShieldAlert className="h-4 w-4" />
              ) : (
                <FlaskConical className="h-4 w-4" />
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <span className="hidden sm:inline-flex items-center rounded-full bg-brand-50 dark:bg-brand-500/15 px-2.5 py-1 text-[11px] font-semibold text-brand-700 dark:text-brand-300 ring-1 ring-inset ring-brand-600/20">
              {ROLE_LABELS[user.role]}
            </span>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
