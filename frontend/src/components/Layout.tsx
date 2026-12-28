import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Database,
  Filter,
  Lock,
  Menu,
  SearchCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { DataSourceMode, NavRoute } from '../types/api';

interface NavItem {
  id: NavRoute;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', description: 'KPIs & file distribution', icon: Activity },
  { id: 'quality', label: 'Data Quality', description: 'Ingestion & rejections', icon: Database },
  { id: 'research', label: 'Research Explorer', description: 'Cohort funnel analysis', icon: Filter },
  { id: 'query', label: 'Secure Query Builder', description: 'Aggregate count API', icon: SearchCode },
  { id: 'privacy', label: 'Privacy Demo', description: 'Suppression & refusal', icon: ShieldCheck },
];

interface LayoutProps {
  activeRoute: NavRoute;
  onSelectRoute: (route: NavRoute) => void;
  mode: DataSourceMode;
  children: React.ReactNode;
}

const ROUTE_META: Record<NavRoute, { title: string; subtitle: string }> = {
  overview: {
    title: 'Clinical Intelligence Overview',
    subtitle: 'Privacy-preserving aggregate metrics across normalized synthetic clinical records',
  },
  quality: {
    title: 'Data Quality & Ingestion',
    subtitle: 'File-by-file record acceptance, validation attrition, and rejection accounting',
  },
  research: {
    title: 'Research Cohort Explorer',
    subtitle: 'Cumulative screening funnel for the official diabetes, metformin, and HbA1c question',
  },
  query: {
    title: 'Secure Aggregate Query Builder',
    subtitle: 'Query unique patient counts by SNOMED diagnosis, generic drug, or LOINC lab threshold',
  },
  privacy: {
    title: 'Privacy & Suppression Demonstration',
    subtitle: 'Live small-count refusal checks (<10) and transparent reporting of active protections',
  },
};

function ModePill({ mode }: { mode: DataSourceMode }) {
  if (mode === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
        <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
        Live API
      </span>
    );
  }
  if (mode === 'demo') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
        <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
        Demo Fixture
      </span>
    );
  }
  if (mode === 'loading') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
        <span className="h-2 w-2 animate-pulse rounded-full bg-teal-500" aria-hidden="true" />
        Connecting
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800">
      <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
      API Offline
    </span>
  );
}

export const Layout: React.FC<LayoutProps> = ({ activeRoute, onSelectRoute, mode, children }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentMeta = ROUTE_META[activeRoute];

  const handleNavigate = (route: NavRoute) => {
    onSelectRoute(route);
    setMobileMenuOpen(false);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center gap-3 border-b border-slate-200/80 px-5">
        <div
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-teal-400 shadow-xs"
          aria-hidden="true"
        >
          <BarChart3 className="h-5 w-5" />
        </div>
        <div>
          <p className="font-display text-base font-bold tracking-tight text-navy-900">ClinTrace</p>
          <p className="text-[11px] font-medium text-slate-500">Clinical Data Platform</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary navigation">
        <p className="px-3 pb-2 text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
          Workspace
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all cursor-pointer ${
                isActive
                  ? 'bg-teal-50/90 text-teal-950 ring-1 ring-teal-200/80'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-navy-900'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  isActive
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-navy-800'
                }`}
                aria-hidden="true"
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{item.label}</span>
                <span className={`block truncate text-[11px] ${isActive ? 'text-teal-800/80' : 'text-slate-400'}`}>
                  {item.description}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200/80 p-4">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-navy-900">
            <Lock className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            Privacy-First Contract
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
            Aggregate counts only. Thresholds below 10 (including 0) are suppressed. Zero patient-level rows leave the local API.
          </p>
        </div>
        <p className="mt-3 px-1 text-[10px] text-slate-400">
          Dumroo Hackathon 2026 · Problem 3
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-navy-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-slate-200/80 lg:block lg:sticky lg:top-0 lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-navy-950/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3.5 right-3.5 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-bold tracking-tight text-navy-900 sm:text-lg">
                  {currentMeta.title}
                </h1>
                <p className="hidden truncate text-xs text-slate-500 sm:block">{currentMeta.subtitle}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 md:inline-flex">
                Synthetic Data Only
              </span>
              <ModePill mode={mode} />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
};
