import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  SearchCode,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard } from '../components/KpiCard';
import { SuppressedNotice } from '../components/EmptyErrorStates';
import type { NavRoute, SummaryResponse } from '../types/api';
import {
  computeAccepted,
  computeOverviewStats,
  formatCohortCount,
  formatCompact,
  formatFileLabel,
  formatInt,
  formatPercent,
  isSuppressed,
} from '../utils/format';

interface OverviewViewProps {
  summary: SummaryResponse;
  isDemo: boolean;
  onNavigate: (route: NavRoute) => void;
}

const FILE_COLORS = ['#0f766e', '#0284c7', '#059669', '#0f172a'];

export const OverviewView: React.FC<OverviewViewProps> = ({ summary, isDemo, onNavigate }) => {
  const [scaleMode, setScaleMode] = useState<'linear' | 'log'>('linear');
  const [isNarrowViewport, setIsNarrowViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 639px)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia('(max-width: 639px)');
    const onChange = (event: MediaQueryListEvent) => setIsNarrowViewport(event.matches);
    setIsNarrowViewport(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const stats = useMemo(() => computeOverviewStats(summary), [summary]);

  const fileChartData = useMemo(
    () =>
      summary.files.map((file, idx) => ({
        name: formatFileLabel(file.name),
        rawName: file.name,
        rows: file.rows,
        plotRows: scaleMode === 'log' ? Math.max(1, file.rows) : file.rows,
        accepted: computeAccepted(file),
        rejected: file.rejected,
        share: stats.totalRows > 0 ? (file.rows / stats.totalRows) * 100 : 0,
        color: FILE_COLORS[idx % FILE_COLORS.length],
      })),
    [summary.files, scaleMode, stats.totalRows]
  );

  const cohortFirstCount = stats.firstCohortStage?.count ?? null;
  const finalStage = stats.finalCohortStage;
  const finalSuppressed = finalStage ? isSuppressed(finalStage.count) : false;

  return (
    <div className="space-y-6 view-enter">
      {/* KPI Grid */}
      <section aria-label="Key platform metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Records Processed"
          value={formatInt(stats.totalRows)}
          subtitle={`Input rows across ${summary.files.length} source files${isDemo ? ' (fixture)' : ''}`}
          icon={FileSpreadsheet}
          tone="navy"
        />
        <KpiCard
          label="Patients Loaded"
          value={stats.patientsAccepted !== null ? formatInt(stats.patientsAccepted) : '—'}
          subtitle={
            stats.patientsInputRows !== null
              ? `${formatInt(stats.patientsInputRows)} input rows (${formatInt(stats.patientsRejected ?? 0)} rejected)`
              : 'No patients file summary returned'
          }
          icon={Users}
          tone="teal"
        />
        <KpiCard
          label="Rejected Records"
          value={formatInt(stats.totalRejected)}
          badge={formatPercent(stats.rejectionRate, 2)}
          subtitle="Includes duplicates and invalid records"
          icon={AlertCircle}
          tone="rose"
        />
        <KpiCard
          label="Data Acceptance Rate"
          value={formatPercent(stats.acceptanceRate, 2)}
          badge="Normalized"
          subtitle={`${formatInt(stats.totalAccepted)} accepted rows retained`}
          icon={CheckCircle2}
          tone="emerald"
          highlight
        />
      </section>

      {/* Prominent Official Research Result */}
      <section
        aria-label="Official research question result"
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="p-6 sm:p-7 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 border border-teal-200/70">
                Official Research Question
              </span>
              {isDemo && (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                  Demo Fixture Only
                </span>
              )}
            </div>
            <h2 className="mt-3 font-display text-lg font-bold leading-snug text-navy-900 sm:text-xl">
              How many patients aged 18 or over when they started metformin, with type 2 diabetes,
              had at least one HbA1c above 5.7% after their first metformin date?
            </h2>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Cumulative cohort criteria: Type 2 diabetes (<code className="font-mono text-xs text-slate-800">SNOMED 44054006</code>)
              at any date, any metformin prescription, age ≥ 18 at earliest metformin <code className="font-mono text-xs text-slate-800">START</code>,
              and HbA1c (<code className="font-mono text-xs text-slate-800">LOINC 4548-4</code>) strictly &gt; 5.7% on a later calendar day.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('research')}
                className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-navy-800 cursor-pointer"
              >
                Explore Cohort Funnel
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('query')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                Run Aggregate Query
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-center border-t border-slate-200/80 bg-slate-50/80 p-6 sm:p-7 lg:col-span-4 lg:border-t-0 lg:border-l">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              {finalStage ? finalStage.stage : 'Final Cohort Stage'}
            </p>
            {finalStage ? (
              finalSuppressed ? (
                <div className="mt-3">
                  <SuppressedNotice
                    compact
                    label="Suppressed (<10)"
                  />
                  <p className="mt-2.5 text-xs text-slate-600">
                    The backend returned <code className="font-mono">null</code> because fewer than 10 patients matched this stage.
                  </p>
                </div>
              ) : (
                <>
                  <p className="mt-1.5 font-display text-4xl font-bold tracking-tight text-teal-700 tabular-nums sm:text-5xl">
                    {formatCohortCount(finalStage.count)}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-slate-600">
                    Unique qualifying patients
                    {cohortFirstCount !== null && cohortFirstCount > 0 && finalStage.count !== null
                      ? ` · ${formatPercent((finalStage.count / cohortFirstCount) * 100, 1)} of Stage 1`
                      : ''}
                  </p>
                </>
              )
            ) : (
              <p className="mt-2 text-sm text-slate-500">No cohort stages returned by API.</p>
            )}
          </div>
        </div>
      </section>

      {/* Main Analytics Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Source File Distribution */}
        <section
          aria-label="Record distribution across source files"
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-navy-900">
                Source File Distribution
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Input row volume across the four normalized clinical CSV files
              </p>
            </div>
            <div
              role="group"
              aria-label="Chart scale toggle"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setScaleMode('linear')}
                className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                  scaleMode === 'linear'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                Linear
              </button>
              <button
                type="button"
                onClick={() => setScaleMode('log')}
                className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                  scaleMode === 'log'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                Log Scale
              </button>
            </div>
          </div>

          <div className="mt-5 h-68 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={fileChartData}
                margin={{ top: 10, right: 16, left: 4, bottom: isNarrowViewport ? 24 : 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  angle={isNarrowViewport ? -28 : 0}
                  textAnchor={isNarrowViewport ? 'end' : 'middle'}
                  height={isNarrowViewport ? 56 : 30}
                  tick={{ fill: '#334155', fontSize: 11, fontWeight: 500 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  scale={scaleMode === 'log' ? 'log' : 'auto'}
                  domain={scaleMode === 'log' ? [1, 'auto'] : [0, 'auto']}
                  allowDataOverflow={false}
                  tickFormatter={(value: number) => formatCompact(value)}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload as (typeof fileChartData)[number];
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
                        <p className="font-semibold text-navy-900">{item.name}.csv</p>
                        <div className="mt-1.5 space-y-1 tabular-nums">
                          <div className="flex justify-between gap-5">
                            <span className="text-slate-500">Input rows</span>
                            <span className="font-semibold text-navy-900">{formatInt(item.rows)}</span>
                          </div>
                          <div className="flex justify-between gap-5">
                            <span className="text-slate-500">Accepted</span>
                            <span className="font-medium text-emerald-700">{formatInt(item.accepted)}</span>
                          </div>
                          <div className="flex justify-between gap-5">
                            <span className="text-slate-500">Rejected</span>
                            <span className="font-medium text-rose-700">{formatInt(item.rejected)}</span>
                          </div>
                          <div className="flex justify-between gap-5 border-t border-slate-100 pt-1">
                            <span className="text-slate-500">Share of total</span>
                            <span className="font-medium text-slate-800">{formatPercent(item.share, 2)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="plotRows" radius={[6, 6, 0, 0]} maxBarSize={64}>
                  {fileChartData.map((entry) => (
                    <Cell key={entry.rawName} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {scaleMode === 'log' && (
            <p className="mt-2 text-[11px] text-slate-500">
              Logarithmic axis highlights smaller tables alongside observations. Hover bars for exact raw counts.
            </p>
          )}
        </section>

        {/* Cumulative Cohort Snapshot */}
        <section
          aria-label="Research cohort funnel snapshot"
          className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-navy-900">Cohort Snapshot</h2>
              <p className="mt-0.5 text-xs text-slate-500">Cumulative unique patient progression</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('research')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              Inspect →
            </button>
          </div>

          <div className="mt-5 flex-1 space-y-4">
            {summary.cohort.map((stage, idx) => {
              const suppressed = isSuppressed(stage.count);
              const pct =
                !suppressed && cohortFirstCount !== null && cohortFirstCount > 0 && stage.count !== null
                  ? Math.min(100, (stage.count / cohortFirstCount) * 100)
                  : 0;
              return (
                <div key={`${stage.stage}-${idx}`} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">
                        {idx + 1}
                      </span>
                      <span className="truncate text-sm font-medium text-navy-900">{stage.stage}</span>
                    </div>
                    {suppressed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                        &lt;10
                      </span>
                    ) : (
                      <span className="text-sm font-bold text-navy-900 tabular-nums">
                        {formatInt(stage.count ?? 0)}
                      </span>
                    )}
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    {suppressed ? (
                      <div className="h-full w-full bg-[repeating-linear-gradient(45deg,#ccfbf1,#ccfbf1_6px,#99f6e4_6px,#99f6e4_12px)]" />
                    ) : (
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(2, pct)}%`,
                          backgroundColor: idx === summary.cohort.length - 1 ? '#059669' : '#0d9488',
                        }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            Counts below 10 are returned as <code className="font-mono">null</code> and displayed as suppressed, never zero.
          </p>
        </section>
      </div>

      {/* Optional Live Normalization Quality Strip */}
      {summary.quality && (
        <section
          aria-label="Live normalization quality metrics"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
            <div>
              <h2 className="font-display text-sm font-bold text-navy-900">
                Normalization Highlights
              </h2>
              <p className="text-[11px] text-slate-500">
                Additional pipeline metrics returned by live <code className="font-mono">GET /api/summary</code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('quality')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              View full audit →
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {typeof summary.quality.mapped_drugs === 'number' && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                <p className="text-[11px] font-medium text-slate-500">Mapped Drugs</p>
                <p className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
                  {formatInt(summary.quality.mapped_drugs)}
                </p>
              </div>
            )}
            {typeof summary.quality.unmapped_drugs === 'number' && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                <p className="text-[11px] font-medium text-slate-500">Unmapped Drugs</p>
                <p className="mt-1 text-lg font-bold text-amber-700 tabular-nums">
                  {formatInt(summary.quality.unmapped_drugs)}
                </p>
              </div>
            )}
            {typeof summary.quality.separate_unit === 'number' && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                <p className="text-[11px] font-medium text-slate-500">Separate Unit</p>
                <p className="mt-1 text-lg font-bold text-sky-700 tabular-nums">
                  {formatInt(summary.quality.separate_unit)}
                </p>
              </div>
            )}
            {typeof summary.quality.unit_alias === 'number' && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                <p className="text-[11px] font-medium text-slate-500">Unit Aliases</p>
                <p className="mt-1 text-lg font-bold text-teal-700 tabular-nums">
                  {formatInt(summary.quality.unit_alias)}
                </p>
              </div>
            )}
            {typeof summary.quality.mass_converted === 'number' && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                <p className="text-[11px] font-medium text-slate-500">Mass Converted</p>
                <p className="mt-1 text-lg font-bold text-navy-900 tabular-nums">
                  {formatInt(summary.quality.mass_converted)}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Quick Action Cards */}
      <section aria-label="Platform capabilities" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            route: 'quality' as NavRoute,
            icon: Database,
            title: 'Data Quality Audit',
            body: 'Compare accepted vs rejected rows and validation attrition across all four source tables.',
          },
          {
            route: 'query' as NavRoute,
            icon: SearchCode,
            title: 'Secure Query Builder',
            body: 'Query aggregate patient counts via POST /api/count for diagnoses, drugs, or lab thresholds.',
          },
          {
            route: 'privacy' as NavRoute,
            icon: ShieldCheck,
            title: 'Privacy Refusal Demo',
            body: 'Trigger the official small-count refusal probe and inspect active vs unimplemented safeguards.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.route}
              type="button"
              onClick={() => onNavigate(card.route)}
              className="group flex items-start gap-4 rounded-xl border border-slate-200/90 bg-white p-5 text-left shadow-xs transition hover:border-teal-300 hover:shadow-sm cursor-pointer"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition group-hover:bg-teal-50 group-hover:text-teal-700">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2 text-sm font-bold text-navy-900">
                  {card.title}
                  <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-700" aria-hidden="true" />
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-slate-500">{card.body}</span>
              </span>
            </button>
          );
        })}
      </section>
    </div>
  );
};
