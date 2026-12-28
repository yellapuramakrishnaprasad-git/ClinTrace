import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  FileWarning,
  FlaskConical,
  Info,
  Layers,
  Pill,
  Scale,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard } from '../components/KpiCard';
import type { SummaryResponse } from '../types/api';
import {
  computeAccepted,
  computeFileAcceptanceRate,
  computeFileRejectionRate,
  computeOverviewStats,
  formatCompact,
  formatFileLabel,
  formatInt,
  formatPercent,
} from '../utils/format';

interface DataQualityViewProps {
  summary: SummaryResponse;
  isDemo: boolean;
}

export const DataQualityView: React.FC<DataQualityViewProps> = ({ summary, isDemo }) => {
  const [chartView, setChartView] = useState<'counts' | 'percent'>('counts');
  const stats = useMemo(() => computeOverviewStats(summary), [summary]);

  const rows = useMemo(
    () =>
      summary.files.map((file) => {
        const accepted = computeAccepted(file);
        const acceptanceRate = computeFileAcceptanceRate(file);
        const rejectionRate = computeFileRejectionRate(file);
        const shareOfTotal = stats.totalRows > 0 ? (file.rows / stats.totalRows) * 100 : 0;
        return {
          ...file,
          label: formatFileLabel(file.name),
          accepted,
          acceptanceRate,
          rejectionRate,
          shareOfTotal,
        };
      }),
    [summary.files, stats.totalRows]
  );

  const highestRejectionFile = useMemo(() => {
    if (rows.length === 0) return null;
    return rows.reduce((prev, curr) => (curr.rejectionRate > prev.rejectionRate ? curr : prev));
  }, [rows]);

  const quality = summary.quality;
  const mappedDrugs = typeof quality?.mapped_drugs === 'number' ? quality.mapped_drugs : null;
  const unmappedDrugs = typeof quality?.unmapped_drugs === 'number' ? quality.unmapped_drugs : null;
  const totalDrugChecks =
    mappedDrugs !== null && unmappedDrugs !== null ? mappedDrugs + unmappedDrugs : null;
  const drugMappingRate =
    mappedDrugs !== null && totalDrugChecks !== null && totalDrugChecks > 0
      ? (mappedDrugs / totalDrugChecks) * 100
      : null;

  const extraQualityEntries = useMemo(() => {
    if (!quality) return [];
    const knownKeys = new Set([
      'mapped_drugs',
      'unmapped_drugs',
      'separate_unit',
      'unit_alias',
      'mass_converted',
    ]);
    return Object.entries(quality).filter(
      ([k, v]) => !knownKeys.has(k) && typeof v === 'number'
    ) as Array<[string, number]>;
  }, [quality]);

  const labNormalizationItems = useMemo(() => {
    if (!quality) return [];
    const items: Array<{ key: string; label: string; count: number; description: string; color: string }> = [];
    if (typeof quality.separate_unit === 'number') {
      items.push({
        key: 'separate_unit',
        label: 'Separate Unit Kept Distinct',
        count: quality.separate_unit,
        description: 'Observation rows preserved in their distinct unit rather than silently mixed.',
        color: '#0284c7',
      });
    }
    if (typeof quality.unit_alias === 'number') {
      items.push({
        key: 'unit_alias',
        label: 'Unit Alias Normalized',
        count: quality.unit_alias,
        description: 'Equivalent unit spellings harmonized into canonical unit labels.',
        color: '#0d9488',
      });
    }
    if (typeof quality.mass_converted === 'number') {
      items.push({
        key: 'mass_converted',
        label: 'Mass Unit Converted',
        count: quality.mass_converted,
        description: 'Numeric lab values mathematically converted to normalized mass units.',
        color: '#059669',
      });
    }
    return items;
  }, [quality]);

  return (
    <div className="space-y-6 view-enter">
      {/* Data Source Attribution */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-600">
          Viewing{' '}
          <span
            className={`font-semibold ${isDemo ? 'text-amber-800' : 'text-emerald-800'}`}
          >
            {isDemo ? 'Demo Fixture (fictional summary.json)' : 'Live Backend (/api/summary)'}
          </span>
        </p>
        <span className="text-[11px] text-slate-500">
          Per contract, <code className="font-mono">rejected</code> counts include duplicate rows.
        </span>
      </div>

      {/* KPI Summary Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Input Rows"
          value={formatInt(stats.totalRows)}
          subtitle={`Across ${summary.files.length} source CSV files`}
          icon={Layers}
          tone="navy"
        />
        <KpiCard
          label="Accepted Rows"
          value={formatInt(stats.totalAccepted)}
          badge={formatPercent(stats.acceptanceRate, 2)}
          subtitle="Loaded into normalized store"
          icon={CheckCircle2}
          tone="emerald"
        />
        <KpiCard
          label="Rejected & Duplicates"
          value={formatInt(stats.totalRejected)}
          badge={formatPercent(stats.rejectionRate, 2)}
          subtitle="Quarantined or deduplicated"
          icon={FileWarning}
          tone="rose"
        />
        <KpiCard
          label="Highest Rejection Rate"
          value={highestRejectionFile ? formatPercent(highestRejectionFile.rejectionRate, 2) : '—'}
          subtitle={
            highestRejectionFile
              ? `${highestRejectionFile.label}.csv (${formatInt(highestRejectionFile.rejected)} rows)`
              : 'No file data'
          }
          icon={AlertTriangle}
          tone="amber"
        />
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-navy-900">
                Accepted vs. Rejected Records
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {chartView === 'counts'
                  ? 'Raw input row breakdown by source table'
                  : 'Proportional share of accepted vs rejected rows per file'}
              </p>
            </div>
            <div
              role="group"
              aria-label="Accepted vs rejected chart display mode"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setChartView('counts')}
                className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                  chartView === 'counts'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                Row Counts
              </button>
              <button
                type="button"
                onClick={() => setChartView('percent')}
                className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                  chartView === 'percent'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                Normalized %
              </button>
            </div>
          </div>

          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#334155', fontSize: 12, fontWeight: 500 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={chartView === 'percent' ? [0, 100] : [0, 'auto']}
                  tickFormatter={(v: number) =>
                    chartView === 'percent' ? `${v}%` : formatCompact(v)
                  }
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload as (typeof rows)[number];
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
                        <p className="font-semibold text-navy-900">{item.name}.csv</p>
                        <div className="mt-1.5 space-y-1 tabular-nums">
                          <div className="flex justify-between gap-5">
                            <span className="text-emerald-700">Accepted</span>
                            <span className="font-semibold text-navy-900">
                              {formatInt(item.accepted)} ({formatPercent(item.acceptanceRate, 2)})
                            </span>
                          </div>
                          <div className="flex justify-between gap-5">
                            <span className="text-rose-700">Rejected</span>
                            <span className="font-semibold text-navy-900">
                              {formatInt(item.rejected)} ({formatPercent(item.rejectionRate, 2)})
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                />
                <Bar
                  dataKey={chartView === 'counts' ? 'accepted' : 'acceptanceRate'}
                  name="Accepted"
                  stackId="a"
                  fill="#0d9488"
                  maxBarSize={64}
                />
                <Bar
                  dataKey={chartView === 'counts' ? 'rejected' : 'rejectionRate'}
                  name="Rejected (incl. duplicates)"
                  stackId="a"
                  fill="#e11d48"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={64}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="font-display text-base font-bold text-navy-900">
            Rejection Rate by File (%)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Isolates relative attrition even when table sizes differ by orders of magnitude
          </p>

          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={rows}
                layout="vertical"
                margin={{ top: 10, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tickCount={4}
                  tickFormatter={(v: number) => (v === 0 ? '0%' : v < 1 ? `${v.toFixed(2)}%` : `${v.toFixed(1)}%`)}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  tick={{ fill: '#334155', fontSize: 12, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  width={92}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload as (typeof rows)[number];
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg tabular-nums">
                        <p className="font-semibold text-navy-900">{item.name}.csv</p>
                        <p className="mt-1 text-rose-700 font-semibold">
                          {formatPercent(item.rejectionRate, 3)} rejected
                        </p>
                        <p className="text-slate-500">
                          {formatInt(item.rejected)} of {formatInt(item.rows)} rows
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="rejectionRate"
                  name="Rejection Rate"
                  fill="#f43f5e"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* File-by-File Statistics Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="border-b border-slate-200/80 px-6 py-4">
          <h2 className="font-display text-base font-bold text-navy-900">
            File-by-File Ingestion Statistics
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Exact counts computed directly from <code className="font-mono">/api/summary</code>
            {isDemo ? ' (currently displaying fictional fixture)' : ''}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th scope="col" className="px-6 py-3.5">Source File</th>
                <th scope="col" className="px-6 py-3.5 text-right">Input Rows</th>
                <th scope="col" className="px-6 py-3.5 text-right">Accepted</th>
                <th scope="col" className="px-6 py-3.5 text-right">Rejected*</th>
                <th scope="col" className="px-6 py-3.5 text-right">Acceptance %</th>
                <th scope="col" className="px-6 py-3.5 text-right">Share of Total</th>
                <th scope="col" className="px-6 py-3.5">Quality Bar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white tabular-nums">
              {rows.map((file) => (
                <tr key={file.name} className="transition hover:bg-slate-50/80">
                  <td className="whitespace-nowrap px-6 py-4">
                    <span className="font-semibold text-navy-900">{file.label}</span>
                    <span className="ml-1 font-mono text-xs text-slate-400">.csv</span>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right font-medium text-slate-800">
                    {formatInt(file.rows)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right font-medium text-emerald-700">
                    {formatInt(file.accepted)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right font-medium text-rose-700">
                    {formatInt(file.rejected)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right">
                    <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      {formatPercent(file.acceptanceRate, 2)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right text-slate-600">
                    {formatPercent(file.shareOfTotal, 2)}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex h-2 w-28 overflow-hidden rounded-full bg-rose-200" aria-hidden="true">
                      <div
                        className="h-full bg-teal-600"
                        style={{ width: `${Math.min(100, Math.max(0, file.acceptanceRate))}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-slate-50/90 font-semibold text-navy-900 tabular-nums">
              <tr>
                <td className="px-6 py-3.5">Total</td>
                <td className="px-6 py-3.5 text-right">{formatInt(stats.totalRows)}</td>
                <td className="px-6 py-3.5 text-right text-emerald-800">{formatInt(stats.totalAccepted)}</td>
                <td className="px-6 py-3.5 text-right text-rose-800">{formatInt(stats.totalRejected)}</td>
                <td className="px-6 py-3.5 text-right">{formatPercent(stats.acceptanceRate, 2)}</td>
                <td className="px-6 py-3.5 text-right">100.00%</td>
                <td className="px-6 py-3.5" />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Extended Normalization Quality Metrics (from live /api/summary.quality) */}
      {quality ? (
        <section
          aria-label="Normalization and mapping quality metrics"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          {/* Drug Name Normalization */}
          <article className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-navy-900">
                  Generic Drug Mapping
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Live <code className="font-mono">quality.mapped_drugs</code> vs.{' '}
                  <code className="font-mono">unmapped_drugs</code>
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <Pill className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
            </div>

            {mappedDrugs !== null && unmappedDrugs !== null && totalDrugChecks !== null ? (
              <div className="mt-5 flex-1 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Mapping Coverage
                    </p>
                    <p className="mt-1 font-display text-3xl font-bold text-emerald-700 tabular-nums">
                      {drugMappingRate !== null ? formatPercent(drugMappingRate, 2) : '—'}
                    </p>
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatInt(totalDrugChecks)} total medication rows
                  </p>
                </div>

                <div>
                  <div
                    className="flex h-3.5 w-full overflow-hidden rounded-full bg-amber-100"
                    role="img"
                    aria-label={`Mapped drugs ${formatInt(mappedDrugs)}, unmapped drugs ${formatInt(unmappedDrugs)}`}
                  >
                    <div
                      className="h-full bg-emerald-600 transition-all duration-500"
                      style={{ width: `${Math.min(100, drugMappingRate ?? 0)}%` }}
                    />
                    <div
                      className="h-full bg-amber-500 transition-all duration-500"
                      style={{ width: `${Math.max(0, 100 - (drugMappingRate ?? 0))}%` }}
                    />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs tabular-nums">
                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3">
                      <p className="font-medium text-emerald-900">Mapped</p>
                      <p className="mt-0.5 text-lg font-bold text-navy-900">
                        {formatInt(mappedDrugs)}
                      </p>
                      <p className="text-[11px] text-emerald-800/80">
                        {drugMappingRate !== null ? formatPercent(drugMappingRate, 2) : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3">
                      <p className="font-medium text-amber-900">Unmapped</p>
                      <p className="mt-0.5 text-lg font-bold text-navy-900">
                        {formatInt(unmappedDrugs)}
                      </p>
                      <p className="text-[11px] text-amber-800/90">
                        {totalDrugChecks > 0
                          ? formatPercent((unmappedDrugs / totalDrugChecks) * 100, 2)
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-500">
                Drug mapping counts were not included in this summary response.
              </p>
            )}
          </article>

          {/* Lab Unit Normalization Actions */}
          <article className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-navy-900">
                  Observation Unit Normalization
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Unit standardization actions recorded during <code className="font-mono">observations.csv</code> ingestion
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                <Scale className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
            </div>

            {labNormalizationItems.length > 0 ? (
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {labNormalizationItems.map((item) => {
                  const Icon =
                    item.key === 'separate_unit'
                      ? FlaskConical
                      : item.key === 'unit_alias'
                      ? ArrowRightLeft
                      : Scale;
                  return (
                    <div
                      key={item.key}
                      className="flex flex-col rounded-xl border border-slate-200/90 bg-slate-50/60 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">{item.key}</span>
                      </div>
                      <p className="mt-3 font-display text-2xl font-bold text-navy-900 tabular-nums">
                        {formatInt(item.count)}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-navy-900">{item.label}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                        {item.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-500">
                No lab unit normalization metrics were returned in this summary response.
              </p>
            )}

            {extraQualityEntries.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  Additional Quality Metrics
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {extraQualityEntries.map(([key, value]) => (
                    <span
                      key={key}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs tabular-nums"
                    >
                      <span className="font-mono text-slate-600">{key}</span>
                      <span className="font-bold text-navy-900">{formatInt(value)}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </article>
        </section>
      ) : (
        <aside className="flex items-start gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 text-xs text-amber-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Normalization metrics unavailable in Demo Fixture:</strong> The fictional{' '}
            <code className="font-mono">summary.json</code> fixture does not include the live{' '}
            <code className="font-mono">quality</code> object (<code className="font-mono">mapped_drugs</code>,{' '}
            <code className="font-mono">unmapped_drugs</code>, <code className="font-mono">separate_unit</code>,{' '}
            <code className="font-mono">unit_alias</code>, <code className="font-mono">mass_converted</code>).
            Connect to the live FastAPI backend to inspect those metrics without fabricated numbers.
          </p>
        </aside>
      )}

      {summary.files.some(file => file.rules) && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold text-navy-900">Import audit by file</h3>
          <p className="mb-3 text-sm text-slate-600">A row can match several cleaning rules. Each rejected row has one recorded reason.</p>
          {summary.files.map(file => (
            <details key={file.name} className="border-t border-slate-100 py-3">
              <summary className="cursor-pointer text-sm font-semibold capitalize">{file.name} · {formatInt(file.rejected)} rejected</summary>
              {Object.entries(file.reasons ?? {}).map(([key,n]) => (
                <p className="mt-2 text-sm text-amber-900" key={key}>Rejected for {key} · {formatInt(n)}</p>
              ))}
              {Object.entries(file.rules ?? {}).map(([key,n]) => (
                <div key={key} className="mt-2 flex justify-between text-sm text-slate-700">
                  <span className="capitalize">{key.replace(/_/g,' ')}</span><span>{formatInt(n)}</span>
                </div>
              ))}
            </details>
          ))}
        </section>
      )}
    </div>
  );
};
