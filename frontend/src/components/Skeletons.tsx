import React from 'react';

export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading clinical summary data">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="skeleton-shimmer h-3 w-24 rounded bg-slate-200" />
              <div className="skeleton-shimmer h-9 w-9 rounded-lg bg-slate-100" />
            </div>
            <div className="skeleton-shimmer mt-4 h-8 w-32 rounded bg-slate-200" />
            <div className="skeleton-shimmer mt-2.5 h-3 w-44 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="skeleton-shimmer h-5 w-48 rounded bg-slate-200" />
          <div className="skeleton-shimmer mt-2 h-3 w-72 rounded bg-slate-100" />
          <div className="skeleton-shimmer mt-6 h-64 w-full rounded-lg bg-slate-100" />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="skeleton-shimmer h-5 w-44 rounded bg-slate-200" />
          <div className="skeleton-shimmer mt-2 h-3 w-64 rounded bg-slate-100" />
          <div className="skeleton-shimmer mt-6 h-64 w-full rounded-lg bg-slate-100" />
        </div>
      </div>
    </div>
  );
};

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading table data">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton-shimmer h-12 w-full rounded-lg bg-slate-100" />
      ))}
    </div>
  );
};
