import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Clock,
  FlaskConical,
  Bug,
} from 'lucide-react';
import { amsService } from '../api/amsService';
import { API_CONFIG } from '../api/client';
import { resetMockDb } from '../api/mockDb';
import { useFaultSim } from '../context/FaultSimContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { E2ETestCase, SimulatedFault } from '../types/ams';
import { ErrorBanner } from '../components/ui/ErrorBanner';

const FAULT_OPTIONS: Array<{ value: SimulatedFault; label: string; desc: string }> = [
  { value: 'none', label: 'Normal (No Fault)', desc: 'Requests behave normally against API.' },
  { value: '401_UNAUTHORIZED', label: '401 Unauthorized', desc: 'Simulates expired JWT — auto-redirects to Login.' },
  { value: '403_FORBIDDEN', label: '403 Forbidden', desc: 'Simulates server-side RBAC refusal; nothing changes.' },
  { value: '404_NOT_FOUND', label: '404 Not Found', desc: 'Simulates missing asset or record.' },
  { value: '409_CONFLICT', label: '409 Conflict', desc: 'Simulates concurrent allocation / duplicate race.' },
  { value: '500_SERVER_ERROR', label: '500 Server Error', desc: 'Simulates unexpected backend failure.' },
  { value: 'TIMEOUT', label: '408 Request Timeout', desc: 'Simulates AbortController timeout.' },
  { value: 'NETWORK_OFFLINE', label: 'Network Offline', desc: 'Simulates unreachable server / offline browser.' },
];

const SECURITY_CONTROLS = [
  { title: 'Role-Based Access Control (UI + Service Layer)', desc: 'UI hides restricted actions AND the API layer independently rejects forged calls with HTTP 403.' },
  { title: 'Authentication & 401 Session Lifecycle', desc: 'Protected routes require sign-in; Bearer token is attached to every request; 401 clears tokens and redirects to /login.' },
  { title: 'Employee Web Portal Block', desc: 'Employee accounts are rejected on web sign-in and directed to the AMS Android app.' },
  { title: 'Duplicate & Race Conflict Handling (409)', desc: 'Duplicate tags/serials show inline field errors preserving user input; allocation conflicts refresh asset status.' },
  { title: 'Open-Redirect Prevention', desc: 'Login ?next= redirect target is strictly validated as an internal relative path.' },
  { title: 'CSV Formula Injection Neutralization (CWE-1236)', desc: 'Exported inventory CSV cells starting with =, +, -, @, tab, or CR are neutralized with a leading apostrophe.' },
  { title: 'XSS & Control Character Hardening', desc: 'No dangerouslySetInnerHTML used anywhere; JSX auto-escapes all outputs; control chars stripped on input.' },
  { title: 'QR Code Privacy Guarantee (AM-10)', desc: 'QR stickers encode ONLY a stable non-sensitive asset ID reference (AMS:ASSET:id:tag) — zero PII.' },
];

export function QaTestingHubPage() {
  const { activeFault, setFault, clearFault } = useFaultSim();
  const { bumpRefresh } = useAuth();
  const toast = useToast();

  const [testCases, setTestCases] = useState<E2ETestCase[]>([]);
  const [oneShot, setOneShot] = useState(true);
  const [probeError, setProbeError] = useState<unknown>(null);

  const load = useCallback(async () => {
    try {
      const list = await amsService.getTestCases();
      setTestCases(list);
    } catch (err) {
      setProbeError(err);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusChange = async (id: string, status: E2ETestCase['status']) => {
    try {
      const updated = await amsService.updateTestCase(id, { status });
      setTestCases((prev) => prev.map((t) => (t.id === id ? updated : t)));
    } catch (err) {
      toast.error('Failed to update test case', err instanceof Error ? err.message : 'Error');
    }
  };

  const handleProbe = async () => {
    setProbeError(null);
    try {
      await amsService.getDashboardSummary();
      toast.success('Probe succeeded (HTTP 200)', 'API responded cleanly with no simulated fault.');
    } catch (err) {
      setProbeError(err);
    }
  };

  const handleResetDemo = () => {
    resetMockDb();
    clearFault();
    bumpRefresh();
    load();
    toast.info('Demo data reset', 'Fresh synthetic dataset restored (16 assets, 5 locations, 6 employees).');
  };

  const passCount = testCases.filter((t) => t.status === 'Pass').length;
  const failCount = testCases.filter((t) => t.status === 'Fail').length;
  const pendingCount = testCases.filter((t) => t.status === 'Not run yet').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            QA, Request Failure &amp; Security Hub
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Verify HTTP error handling, review built-in security controls, and track Shyam's 12 end-to-end test cases.
          </p>
        </div>
        {API_CONFIG.useMock && (
          <button type="button" onClick={handleResetDemo} className="btn-secondary !py-2 !text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        )}
      </div>

      {/* Fault Simulator */}
      <div className="card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
              <Bug className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">API Request Failure Simulator</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inject realistic HTTP/network errors to prove graceful UI recovery.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={oneShot}
              onChange={(e) => setOneShot(e.target.checked)}
              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            One-shot (auto-clear after next request)
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {FAULT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFault(opt.value, opt.value === 'none' ? false : oneShot)}
              className={`text-left rounded-xl border p-3 transition-all ${
                activeFault === opt.value
                  ? opt.value === 'none'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10'
                    : 'border-amber-500 bg-amber-50 dark:bg-amber-500/10 ring-1 ring-amber-500/30'
                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <p className="text-xs font-bold text-slate-900 dark:text-white">{opt.label}</p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{opt.desc}</p>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button type="button" onClick={handleProbe} className="btn-primary !py-2 !text-xs">
            <FlaskConical className="h-3.5 w-3.5" />
            Send Test Request
          </button>
          {activeFault !== 'none' && (
            <button type="button" onClick={clearFault} className="btn-secondary !py-2 !text-xs">
              Clear Active Fault
            </button>
          )}
        </div>

        <ErrorBanner error={probeError} onRetry={handleProbe} />
      </div>

      {/* Security Controls Audit */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Implemented Security Controls</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified across authentication, authorization, input validation, and exports.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SECURITY_CONTROLS.map((ctrl) => (
            <div key={ctrl.title} className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">{ctrl.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{ctrl.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive E2E Test Matrix (all 12 rows from Shyam's PDF pp. 11–12) */}
      <div className="card overflow-hidden">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              End-to-End Test Matrix (12 Scenarios)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Matches the full end-to-end validation plan from the AMS documentation.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 px-2.5 py-1">
              <CheckCircle2 className="h-3.5 w-3.5" /> {passCount} Pass
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 px-2.5 py-1">
              <XCircle className="h-3.5 w-3.5" /> {failCount} Fail
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 px-2.5 py-1">
              <Clock className="h-3.5 w-3.5" /> {pendingCount} Not run
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">ID</th>
                <th className="px-5 py-3">Scenario</th>
                <th className="px-5 py-3">Where</th>
                <th className="px-5 py-3">Expected Result</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {testCases.map((tc) => (
                <tr key={tc.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-3 font-mono font-bold text-slate-500 whitespace-nowrap">{tc.id}</td>
                  <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{tc.title}</td>
                  <td className="px-5 py-3 text-slate-500 whitespace-nowrap">{tc.where}</td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300 max-w-md">{tc.expected}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <select
                      aria-label={`Status for ${tc.id}`}
                      value={tc.status}
                      onChange={(e) => handleStatusChange(tc.id, e.target.value as E2ETestCase['status'])}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold focus:outline-none ${
                        tc.status === 'Pass'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:border-emerald-500/40 dark:text-emerald-300'
                          : tc.status === 'Fail'
                          ? 'border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:border-rose-500/40 dark:text-rose-300'
                          : 'border-slate-200 bg-white text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <option value="Not run yet">Not run yet</option>
                      <option value="Pass">Pass</option>
                      <option value="Fail">Fail</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/10 p-4 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Automated tests included:</strong> Run <code>npm test</code> in the project folder to execute all Vitest + React Testing Library checks covering authentication, RBAC hidden buttons, registration conflicts, allocation validation, returns, transfers, maintenance, disposals, Lost &amp; Found, and security/error handling.
        </span>
      </div>
    </div>
  );
}
