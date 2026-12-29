import { Link } from 'react-router-dom';
import { ShieldBan, ArrowLeft } from 'lucide-react';

export function ForbiddenPage({ message }: { message?: string }) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="card max-w-md w-full p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
          <ShieldBan className="h-7 w-7" />
        </div>
        <p className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400">HTTP 403 · FORBIDDEN</p>
        <h1 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">Access Restricted</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          {message ?? 'You do not have permission to view this screen or perform this action.'}
        </p>
        <Link to="/dashboard" className="btn-primary mt-6 w-full">
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
