import { Link } from 'react-router-dom';
import { FileQuestion, ArrowLeft } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="card max-w-md w-full p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
          <FileQuestion className="h-7 w-7" />
        </div>
        <p className="font-mono text-xs font-bold text-slate-400">HTTP 404</p>
        <h1 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">Page Not Found</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          The page you tried to open does not exist or has been moved.
        </p>
        <Link to="/dashboard" className="btn-primary mt-6 w-full">
          <ArrowLeft className="h-4 w-4" />
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}
