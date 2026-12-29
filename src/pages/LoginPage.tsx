import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Boxes,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  UserCog,
  Wrench,
  CheckSquare,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DEMO_ACCOUNTS } from '../api/mockDb';
import { API_CONFIG, ApiError } from '../api/client';
import { getSafeRedirectPath } from '../utils/format';
import { ROLE_LABELS } from '../utils/rules';
import type { UserRole } from '../types/ams';

const ROLE_ICON: Record<UserRole, typeof UserCog> = {
  ADMIN: UserCog,
  COORDINATOR: Wrench,
  APPROVER: CheckSquare,
  EMPLOYEE: Smartphone,
};

export function LoginPage() {
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEmployeeNotice, setIsEmployeeNotice] = useState(false);

  const expiredNotice = searchParams.get('reason') === 'expired';
  const nextPath = getSafeRedirectPath(searchParams.get('next'), '/dashboard');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsEmployeeNotice(false);

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    try {
      await login(email.trim(), password);
      navigate(nextPath, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMPLOYEE_ANDROID_ONLY') {
        setIsEmployeeNotice(true);
      }
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.'
      );
    }
  };

  const fillDemo = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setErrorMessage(null);
    setIsEmployeeNotice(false);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
      {/* Left hero showcase panel */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-12 flex-col justify-between text-white">
        <div className="absolute inset-0 bg-grid-subtle opacity-25" aria-hidden="true" />
        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-brand-500/25 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" aria-hidden="true" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-sky-400 shadow-lg shadow-brand-500/30">
            <Boxes className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-lg font-extrabold tracking-tight">AssetFlow AMS</p>
            <p className="text-xs text-indigo-200/80">Asset &amp; Inventory Management Platform</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-medium text-indigo-100 backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Role-based access &amp; immutable audit trail
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight leading-[1.15]">
            Track every asset from purchase to retirement.
          </h1>
          <p className="text-sm text-indigo-100/75 leading-relaxed">
            Register company hardware, issue equipment to employees, manage returns and repairs,
            route transfer &amp; disposal approvals, and verify every status change with complete end-to-end history.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              { label: '5 Controlled Statuses', sub: 'Available → Retired & Lost' },
              { label: 'Approval Workflows', sub: 'Transfers & Disposals' },
              { label: 'QR Sticker Labels', sub: 'Non-sensitive IDs only' },
              { label: 'Fault & Security QA', sub: '401 / 403 / 409 tested' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-white/5 border border-white/10 p-3.5 backdrop-blur-sm">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  {item.label}
                </p>
                <p className="mt-1 text-[11px] text-indigo-200/70">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-indigo-200/60 border-t border-white/10 pt-5">
          <span>API mode: {API_CONFIG.useMock ? 'Built-in Synthetic Demo API' : API_CONFIG.baseUrl}</span>
          <span>Web Portal · v1.0</span>
        </div>
      </div>

      {/* Right login card */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5 justify-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-sky-500 text-white">
              <Boxes className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              AssetFlow AMS
            </span>
          </div>

          <div className="card p-7 sm:p-8 shadow-elevated">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Sign in
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Administrator, Coordinator &amp; Approver web portal.
              </p>
            </div>

            {expiredNotice && !errorMessage && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 p-3 text-xs text-amber-800 dark:text-amber-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>Your session expired (401). Please sign in again to continue.</span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className={`mb-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                  isEmployeeNotice
                    ? 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200'
                    : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
                }`}
              >
                {isEmployeeNotice ? (
                  <Smartphone className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="label-text">Email address</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@ams.demo"
                    className="input-field pl-10"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="label-text">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="input-field pl-10 pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={isLoading} className="btn-primary w-full !py-3">
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in to AssetFlow
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Synthetic Demo Accounts Quick-Fill */}
          {API_CONFIG.useMock && (
            <div className="card p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                Synthetic Demo Accounts (Click to Autofill)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acct) => {
                  const Icon = ROLE_ICON[acct.user.role];
                  const isEmp = acct.user.role === 'EMPLOYEE';
                  return (
                    <button
                      key={acct.user.id}
                      type="button"
                      onClick={() => fillDemo(acct.user.email, acct.demoPass)}
                      className={`text-left rounded-xl border p-2.5 transition-all hover:border-brand-400 hover:bg-brand-50/50 dark:hover:bg-brand-500/10 ${
                        isEmp
                          ? 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/30'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon className={`h-3.5 w-3.5 ${isEmp ? 'text-sky-500' : 'text-brand-600 dark:text-brand-400'}`} />
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {ROLE_LABELS[acct.user.role]}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {acct.user.email}
                      </p>
                      {isEmp && (
                        <p className="mt-0.5 text-[10px] text-sky-600 dark:text-sky-400 font-medium">
                          Tests Android-only block
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
