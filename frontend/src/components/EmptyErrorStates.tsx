import React from 'react';
import { FlaskConical, RefreshCw, ServerOff, ShieldAlert, ShieldCheck } from 'lucide-react';

interface OfflineStateProps {
  title?: string;
  description?: string;
  errorDetail?: string | null;
  onRetry: () => void;
  onLoadDemo: () => void;
}

export const OfflineStatePanel: React.FC<OfflineStateProps> = ({
  title = 'Waiting for Local ClinTrace API',
  description = 'This view requires aggregate summary data from GET /api/summary served at http://127.0.0.1:8000 via the Vite proxy.',
  errorDetail,
  onRetry,
  onLoadDemo,
}) => {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs sm:p-10">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
        <ServerOff className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="mt-4 font-display text-lg font-semibold text-navy-900">{title}</h2>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">{description}</p>
      {errorDetail && (
        <p className="mx-auto mt-3 max-w-xl rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-mono text-xs text-rose-800">
          {errorDetail}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-navy-800 cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry Live Connection
        </button>
        <button
          type="button"
          onClick={onLoadDemo}
          className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-950 transition hover:bg-amber-100 cursor-pointer"
        >
          <FlaskConical className="h-4 w-4 text-amber-700" aria-hidden="true" />
          Explore in Demo Mode (Fixture)
        </button>
      </div>
      <p className="mt-4 text-xs text-slate-500">
        Demo mode loads the fictional <code className="font-mono">summary.json</code> fixture strictly for layout inspection and labels every chart clearly.
      </p>
    </section>
  );
};

interface SuppressedNoticeProps {
  compact?: boolean;
  label?: string;
  detail?: string;
}

export const SuppressedNotice: React.FC<SuppressedNoticeProps> = ({
  compact = false,
  label = 'Suppressed (<10)',
  detail = 'Counts under 10 (including zero) are withheld to prevent patient re-identification. Never displayed as zero.',
}) => {
  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-900"
        title={detail}
      >
        <ShieldAlert className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
        {label}
      </span>
    );
  }

  return (
    <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-left">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-800">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-semibold text-navy-900">{label}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">{detail}</p>
        </div>
      </div>
    </div>
  );
};

export const EmptyStateCard: React.FC<{ title: string; description: string }> = ({
  title,
  description,
}) => (
  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center">
    <ShieldCheck className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
    <p className="mt-3 text-sm font-semibold text-slate-800">{title}</p>
    <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">{description}</p>
  </div>
);
