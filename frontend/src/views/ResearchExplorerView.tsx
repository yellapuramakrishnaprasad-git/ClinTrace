import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FlaskConical,
  Pill,
  ShieldAlert,
  Stethoscope,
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
import { SuppressedNotice } from '../components/EmptyErrorStates';
import type { SummaryResponse } from '../types/api';
import {
  formatCohortCount,
  formatInt,
  formatPercent,
  isSuppressed,
} from '../utils/format';

interface ResearchExplorerViewProps {
  summary: SummaryResponse;
  isDemo: boolean;
}

interface StageMetadata {
  codeLabel: string;
  ruleSummary: string;
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

const STAGE_METADATA: StageMetadata[] = [
  {
    codeLabel: 'SNOMED 44054006',
    ruleSummary: 'Type 2 diabetes diagnosis anytime',
    detail:
      'Matches unique patients with a diagnosis recorded as "Diabetes" (SNOMED code 44054006) across any date in conditions.csv.',
    icon: Stethoscope,
    color: '#0f172a',
  },
  {
    codeLabel: 'Generic: metformin',
    ruleSummary: 'Diabetes + any metformin prescription',
    detail:
      'Filters the diabetic cohort to patients who have at least one normalized metformin row in medications.csv. Earliest START date defines the index date.',
    icon: Pill,
    color: '#0f766e',
  },
  {
    codeLabel: 'Age >= 18 at START',
    ruleSummary: 'Adult on earliest metformin start date',
    detail:
      'Calculates patient age strictly on their earliest metformin START calendar date (not current date) and retains patients aged 18 years or older.',
    icon: CalendarClock,
    color: '#0d9488',
  },
  {
    codeLabel: 'LOINC 4548-4 > 5.7%',
    ruleSummary: 'Elevated HbA1c on a strictly later day',
    detail:
      'Retains adult diabetic metformin starters with at least one normalized HbA1c observation (LOINC 4548-4, %) strictly above 5.7% on a calendar day AFTER their first metformin date.',
    icon: FlaskConical,
    color: '#059669',
  },
];

function getStageMeta(idx: number): StageMetadata {
  return (
    STAGE_METADATA[idx] ?? {
      codeLabel: `Stage ${idx + 1}`,
      ruleSummary: 'Cumulative cohort filter',
      detail: 'Additional cohort screening stage returned by the backend summary API.',
      icon: CheckCircle2,
      color: '#0d9488',
    }
  );
}

export const ResearchExplorerView: React.FC<ResearchExplorerViewProps> = ({ summary, isDemo }) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(
    Math.max(0, summary.cohort.length - 1)
  );

  const safeIdx = Math.min(selectedIdx, Math.max(0, summary.cohort.length - 1));
  const stage1Count = summary.cohort.length > 0 ? summary.cohort[0].count : null;

  const enrichedStages = useMemo(
    () =>
      summary.cohort.map((stage, idx) => {
        const meta = getStageMeta(idx);
        const prev = idx > 0 ? summary.cohort[idx - 1] : null;
        const suppressed = isSuppressed(stage.count);

        const canComputeVsPrev =
          prev !== null &&
          !isSuppressed(prev.count) &&
          prev.count > 0 &&
          !suppressed &&
          stage.count !== null;

        const excludedFromPrev =
          prev !== null &&
          !isSuppressed(prev.count) &&
          !suppressed &&
          stage.count !== null
            ? Math.max(0, prev.count - stage.count)
            : null;

        const retentionVsPrev = canComputeVsPrev
          ? ((stage.count as number) / (prev!.count as number)) * 100
          : null;

        const retentionVsFirst =
          !suppressed &&
          stage.count !== null &&
          stage1Count !== null &&
          stage1Count > 0
            ? (stage.count / stage1Count) * 100
            : null;

        return {
          ...stage,
          idx,
          meta,
          suppressed,
          excludedFromPrev,
          retentionVsPrev,
          retentionVsFirst,
          chartValue: suppressed ? 0 : stage.count ?? 0,
        };
      }),
    [summary.cohort, stage1Count]
  );

  const activeStage = enrichedStages[safeIdx] ?? null;

  return (
    <div className="space-y-6 view-enter">
      {/* Official Research Question Header */}
      <section className="rounded-2xl border border-teal-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-900">
            Official Research Question
          </span>
          {isDemo && (
            <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
              Demo Fixture Data
            </span>
          )}
        </div>
        <blockquote className="mt-3 font-display text-lg font-bold leading-snug text-navy-900 sm:text-xl">
          “How many patients aged 18 or over when they started metformin, with type 2 diabetes,
          had at least one HbA1c above 5.7% after their first metformin date?”
        </blockquote>
        <p className="mt-2 text-xs text-slate-600">
          All stages below are cumulative unique patient counts. Calendar dates are evaluated as written in source files (no timezone shift).
        </p>
      </section>

      {/* Interactive Funnel Visualization + Stage Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-label="Interactive cohort funnel"
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-navy-900">
                Cumulative Cohort Funnel
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Select any stage card or bar to inspect inclusion criteria and attrition
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2.5" role="listbox" aria-label="Cohort stages">
            {enrichedStages.map((item) => {
              const isSelected = item.idx === safeIdx;
              const widthPct = item.suppressed
                ? 100
                : stage1Count && stage1Count > 0 && item.count !== null
                ? Math.max(8, (item.count / stage1Count) * 100)
                : 8;
              return (
                <button
                  key={`${item.stage}-${item.idx}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => setSelectedIdx(item.idx)}
                  className={`group w-full rounded-xl border p-3.5 text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-teal-400 bg-teal-50/50 ring-1 ring-teal-200'
                      : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: item.meta.color }}
                      >
                        {item.idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-navy-900">{item.stage}</p>
                        <p className="truncate text-[11px] font-mono text-slate-500">
                          {item.meta.codeLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.suppressed ? (
                        <SuppressedNotice compact label="Suppressed (<10)" />
                      ) : (
                        <div className="text-right tabular-nums">
                          <p className="text-base font-bold text-navy-900">
                            {formatInt(item.count ?? 0)}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {item.retentionVsFirst !== null
                              ? `${formatPercent(item.retentionVsFirst, 1)} of Stage 1`
                              : '—'}
                          </p>
                        </div>
                      )}
                      <ChevronRight
                        className={`h-4 w-4 transition ${
                          isSelected ? 'text-teal-700 translate-x-0.5' : 'text-slate-300 group-hover:text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    {item.suppressed ? (
                      <div
                        className="h-full w-full bg-[repeating-linear-gradient(45deg,#ccfbf1,#ccfbf1_6px,#99f6e4_6px,#99f6e4_12px)]"
                        title="Suppressed (<10) — bar width hidden to prevent inferring count"
                      />
                    ) : (
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, widthPct)}%`,
                          backgroundColor: item.meta.color,
                        }}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Stage Inspector Panel */}
        <section
          aria-label="Selected cohort stage details"
          className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5"
        >
          {activeStage ? (
            <>
              <div className="flex items-start gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: activeStage.meta.color }}
                  aria-hidden="true"
                >
                  <activeStage.meta.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Stage {activeStage.idx + 1} of {enrichedStages.length}
                  </p>
                  <h2 className="font-display text-lg font-bold text-navy-900">
                    {activeStage.stage}
                  </h2>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-4">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Unique Patients
                </p>
                {activeStage.suppressed ? (
                  <div className="mt-2">
                    <SuppressedNotice
                      label="Count Suppressed (<10)"
                      detail="Backend returned null for this stage because fewer than 10 unique patients matched. Ratios and excluded deltas are also withheld to prevent back-calculation."
                    />
                  </div>
                ) : (
                  <p className="mt-1 font-display text-3xl font-bold text-navy-900 tabular-nums">
                    {formatCohortCount(activeStage.count)}
                  </p>
                )}
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200/80 p-3">
                  <dt className="text-slate-500">Retained vs. Stage 1</dt>
                  <dd className="mt-1 text-base font-bold text-teal-700 tabular-nums">
                    {activeStage.suppressed
                      ? 'Withheld'
                      : activeStage.retentionVsFirst !== null
                      ? formatPercent(activeStage.retentionVsFirst, 1)
                      : '—'}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-200/80 p-3">
                  <dt className="text-slate-500">Retained vs. Previous</dt>
                  <dd className="mt-1 text-base font-bold text-navy-900 tabular-nums">
                    {activeStage.idx === 0
                      ? 'Baseline (100%)'
                      : activeStage.retentionVsPrev !== null
                      ? formatPercent(activeStage.retentionVsPrev, 1)
                      : 'Withheld'}
                  </dd>
                </div>
                <div className="col-span-2 rounded-xl border border-slate-200/80 p-3">
                  <dt className="text-slate-500">Excluded at this filter step</dt>
                  <dd className="mt-1 text-sm font-bold text-rose-700 tabular-nums">
                    {activeStage.idx === 0
                      ? '0 (Entry criterion)'
                      : activeStage.excludedFromPrev !== null
                      ? `${formatInt(activeStage.excludedFromPrev)} patients removed`
                      : 'Withheld to prevent inferring suppressed count'}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 flex-1 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-navy-900">
                  Criteria: <span className="font-mono text-teal-800">{activeStage.meta.codeLabel}</span>
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {activeStage.meta.detail}
                </p>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">No cohort stages available.</p>
          )}
        </section>
      </div>

      {/* Comparative Bar Chart */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-navy-900">
              Stage-by-Stage Cohort Comparison
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Suppressed stages (&lt;10) are excluded from bar magnitude to avoid implying zero
            </p>
          </div>
          {enrichedStages.some((s) => s.suppressed) && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-900">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Contains suppressed stage(s)
            </span>
          )}
        </div>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={enrichedStages}
              margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="stage"
                tick={{ fill: '#334155', fontSize: 12, fontWeight: 500 }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => formatInt(v)}
                tick={{ fill: '#64748b', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <Tooltip
                cursor={{ fill: '#f8fafc' }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const item = payload[0].payload as (typeof enrichedStages)[number];
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
                      <p className="font-semibold text-navy-900">{item.stage}</p>
                      <p className="mt-1 font-mono text-[11px] text-slate-500">{item.meta.codeLabel}</p>
                      <p className="mt-1.5 font-bold text-teal-700 tabular-nums">
                        {item.suppressed ? 'Suppressed (<10)' : `${formatInt(item.count ?? 0)} unique patients`}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="chartValue"
                radius={[6, 6, 0, 0]}
                maxBarSize={72}
                onClick={(_, index) => setSelectedIdx(index)}
                className="cursor-pointer"
              >
                {enrichedStages.map((entry) => (
                  <Cell
                    key={entry.stage}
                    fill={entry.suppressed ? '#cbd5e1' : entry.meta.color}
                    fillOpacity={entry.idx === safeIdx ? 1 : 0.72}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
};
