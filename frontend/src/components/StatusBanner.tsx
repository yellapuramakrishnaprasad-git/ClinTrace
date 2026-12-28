import React from 'react';
import { Activity, AlertTriangle, Database, FlaskConical, RefreshCw, ServerOff } from 'lucide-react';
import type { DataSourceMode } from '../types/api';

interface StatusBannerProps {
  mode: DataSourceMode;
  errorMessage?: string | null;
  lastUpdated?: string | null;
  onRetryLive: () => void;
  onEnableDemo: () => void;
  onExitDemo: () => void;
}

export const StatusBanner: React.FC<StatusBannerProps> = ({
  mode,
  errorMessage,
  lastUpdated,
  onRetryLive,
  onEnableDemo,
  onExitDemo,
}) => {
  if (mode === 'loading') {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-600 shadow-xs"
      >
        <div className="flex items-center gap-2.5">
          <RefreshCw className="h-4 w-4 animate-spin text-teal-600" aria-hidden="true" />
          <span className="font-medium text-slate-800">Connecting to local API</span>
          <span className="hidden text-slate-400 sm:inline">GET /api/summary</span>
        </div>
        <span className="text-xs text-slate-500">Vite proxy → 127.0.0.1:8000</span>
      </div>
    );
  }

  if (mode === 'live') {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2.5 text-sm"
      >
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-50" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-600" />
          </span>
          <Database className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span className="font-semibold text-emerald-950">Live Backend Data</span>
          <span className="hidden text-emerald-800/80 sm:inline">
            Aggregate results from <code className="font-mono text-xs">/api/summary</code>
          </span>
        </div>
        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="text-xs text-emerald-800/80 tabular-nums">Updated {lastUpdated}</span>
          )}
          <button
            type="button"
            onClick={onRetryLive}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-900 transition hover:bg-emerald-50 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'demo') {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/90 bg-amber-50 px-4 py-2.5 text-sm"
      >
        <div className="flex items-start gap-2.5 sm:items-center">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 sm:mt-0" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center rounded-md bg-amber-200/80 px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-amber-950 uppercase">
              Demo Mode — Fictional Fixture
            </span>
            <span className="text-amber-900">
              Showing <code className="font-mono text-xs">summary.json</code> layout fixture only. Not actual clinical dataset output.
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRetryLive}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-amber-800 cursor-pointer"
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Retry Live API
          </button>
          <button
            type="button"
            onClick={onExitDemo}
            className="inline-flex items-center rounded-lg border border-amber-400 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-950 transition hover:bg-amber-100 cursor-pointer"
          >
            Exit Demo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm"
    >
      <div className="flex items-start gap-2.5 sm:items-center">
        <ServerOff className="mt-0.5 h-4 w-4 shrink-0 text-rose-700 sm:mt-0" aria-hidden="true" />
        <div>
          <p className="font-semibold text-rose-950">Backend API Offline — No Mock Data Loaded</p>
          <p className="mt-0.5 text-xs text-rose-800">
            {errorMessage || 'Could not reach GET /api/summary on http://127.0.0.1:8000.'} ClinTrace never silently falls back to fixture data.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onRetryLive}
          className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-navy-800 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry API
        </button>
        <button
          type="button"
          onClick={onEnableDemo}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950 transition hover:bg-amber-100 cursor-pointer"
        >
          <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
          Load Demo Fixture
        </button>
      </div>
    </div>
  );
};
