import { AlertCircle, RefreshCw, ShieldBan, WifiOff, Clock } from 'lucide-react';
import { ApiError } from '../../api/client';

interface ErrorBannerProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorBanner({ error, title, onRetry, className = '' }: ErrorBannerProps) {
  if (!error) return null;
  const apiErr = error instanceof ApiError ? error : null;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : 'An unexpected error occurred.';

  const isForbidden = apiErr?.isForbidden;
  const isOffline = apiErr?.code === 'NETWORK_OFFLINE';
  const isTimeout = apiErr?.code === 'TIMEOUT';
  const isConflict = apiErr?.isConflict;

  const heading =
    title ??
    (isForbidden
      ? 'Action not permitted (403)'
      : isConflict
      ? 'Conflict detected (409)'
      : isOffline
      ? 'Connection lost'
      : isTimeout
      ? 'Request timed out'
      : apiErr?.status
      ? `Request failed (HTTP ${apiErr.status})`
      : 'Something went wrong');

  return (
    <div
      role="alert"
      className={`rounded-2xl border p-4 flex items-start gap-3.5 ${
        isConflict || isTimeout
          ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-200'
          : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-200'
      } ${className}`}
    >
      <div className="mt-0.5 shrink-0">
        {isForbidden ? (
          <ShieldBan className="h-5 w-5" />
        ) : isOffline ? (
          <WifiOff className="h-5 w-5" />
        ) : isTimeout ? (
          <Clock className="h-5 w-5" />
        ) : (
          <AlertCircle className="h-5 w-5" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold">{heading}</p>
        <p className="mt-0.5 text-xs leading-relaxed opacity-90">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-white dark:hover:bg-slate-900 transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
